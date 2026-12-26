// Only called when the visitor explicitly selects or resets the demo.
function fictional(now = F.today()) {
  const { blank, uid, shift, days } = F,
    s = blank();
  s.accounts = [
    { id: "wallet", name: "Cash wallet", amount: 250000 },
    { id: "savings", name: "Campus savings", amount: 1180000 },
  ];
  for (let i = 0; i < 6; i++) {
    let date = shift(now, -i),
      m = date.slice(0, 7);
    let records = [
      ["Internship", "Salary", 18500],
      ["Family allowance", "Allowance", 3500],
      ["Hostel rent", "Housing", 6500],
      ["Campus café", "Food", 420 + i * 60],
      ["Metro pass", "Transport", 950],
      ["Course books", "Academics", 1680 - i * 100],
      ["Fresh market", "Food", 1830 + i * 120],
      ["Movie night", "Entertainment", 580],
      ["Headphones", "Shopping", 1299 + i * 90],
      ["Lunch with friends", "Food", 650],
    ];
    records.forEach(([name, cat, amount], j) =>
      s.tx.push({
        id: uid(),
        name,
        cat,
        amount: amount * 100,
        date:
          m +
          "-" +
          String(Math.min(+date.slice(-2), 1 + j * 2)).padStart(2, "0"),
        type: j < 2 ? "Income" : "Expense",
        account: j === 9 ? "wallet" : "savings",
      }),
    );
    s.plans[m] = {
      income: 2600000,
      buffer: 200000,
      limits: {
        Food: 420000,
        Shopping: 180000,
        Housing: 650000,
        Utilities: 140000,
        Transport: 150000,
        Entertainment: 120000,
        Academics: 200000,
      },
      locked: [],
    };
  }
  s.goals = [
    ["New laptop", 65000, 36800, 6, "High"],
    ["Goa trip", 20000, 7200, 5, "Medium"],
    ["Emergency fund", 30000, 11200, 9, "High"],
  ].map(([name, a, b, n, priority]) => ({
    id: uid(),
    name,
    amount: a * 100,
    saved: b * 100,
    date: shift(now, n),
    priority,
  }));
  s.events = [
    ["Wi-Fi bill", "Utilities", 799, 2],
    ["Design project", "Freelance", 4000, 5],
    ["Music plan", "Subscriptions", 119, 9],
    ["Room rent", "Housing", 6500, 18],
    ["Internship", "Salary", 18500, 24],
  ].map(([name, cat, a, n], i) => ({
    id: uid(),
    name,
    cat,
    amount: a * 100,
    date: days(now, n),
    type: [1, 4].includes(i) ? "Income" : "Expense",
    repeat: i !== 1,
    anchor: +days(now, n).slice(-2),
    closed: false,
  }));
  return s;
}
const DB = (() => {
  const { check, cats, valid, today } = F;
  // Validate the entire candidate snapshot before replacing anything.
  function validate(s) {
    let ids = new Set();
    const amount = (n, min = 0) =>
      Number.isSafeInteger(n) && n >= min && n <= 1e11;
    const obj = (o) => o && Object.getPrototypeOf(o) === Object.prototype;
    check(
      obj(s) && obj(s.plans) && s.accounts?.length,
      "Invalid workspace format.",
    );
    for (let k of ["accounts", "events", "goals", "tx"]) {
      check(
        Array.isArray(s[k]) && s[k].length <= 10000,
        "Invalid or oversized collection.",
      );
      for (let r of s[k]) {
        check(
          obj(r) &&
            typeof r.id === "string" &&
            /^[a-zA-Z0-9_-]{1,80}$/.test(r.id) &&
            !ids.has(r.id),
          "Missing or duplicate ID.",
        );
        ids.add(r.id);
        check(
          typeof r.name === "string" && r.name.trim() && r.name.length <= 120,
          "Enter a name up to 120 characters.",
        );
        if (k === "accounts") {
          check(r.amount === null || amount(r.amount));
          continue;
        }
        check(
          amount(r.amount, 1) && valid(r.date),
          "Check the amount and calendar date.",
        );
        if (k === "goals") {
          check(
            amount(r.saved) &&
              r.saved <= r.amount &&
              ["High", "Medium", "Low"].includes(r.priority),
            "Check the priority and keep saved funds within the target.",
          );
          continue;
        }
        check(
          cats.includes(r.cat) &&
            ["Expense", "Income", "Transfer"].includes(r.type),
          "Check the category or transaction type.",
        );
        if (k === "events")
          check(
            r.type !== "Transfer" &&
              typeof r.repeat === "boolean" &&
              typeof r.closed === "boolean" &&
              Number.isInteger(r.anchor) &&
              r.anchor >= 1 &&
              r.anchor <= 31,
          );
        else {
          check(r.date <= today(), "Record future activity under Upcoming.");
          let exists = (id) => s.accounts.some((a) => a.id === id);
          check(
            exists(r.account) &&
              (r.type !== "Transfer" || (exists(r.to) && r.to !== r.account)),
            "Choose valid accounts. Transfers require two different accounts.",
          );
        }
      }
    }
    check(
      new Set(s.accounts.map((a) => a.name.trim().toLowerCase())).size ===
        s.accounts.length,
      "Choose a unique account name.",
    );
    for (let [m, b] of Object.entries(s.plans)) {
      check(
        valid(m + "-01") &&
          obj(b) &&
          obj(b.limits) &&
          Array.isArray(b.locked) &&
          b.locked.every((c) => cats.includes(c)) &&
          (b.income === null || amount(b.income)) &&
          amount(b.buffer),
      );
      for (let [c, n] of Object.entries(b.limits))
        check(cats.includes(c) && amount(n));
    }
    return s;
  }
  let memory = {},
    temporary = false;
  function read(key) {
    try {
      if (!temporary) return localStorage.getItem("focus1." + key);
    } catch {
      temporary = true;
    }
    return memory[key];
  }
  function write(key, value) {
    memory[key] = value;
    try {
      if (!temporary) localStorage.setItem("focus1." + key, value);
    } catch {
      temporary = true;
    }
  }
  function backup(mode, s) {
    return JSON.stringify({ version: 1, mode, data: validate(s) }, null, 2);
  }
  function decode(mode, text) {
    let x = JSON.parse(text);
    check(
      x.version === 1 && x.mode === mode,
      "Use a version 1 backup from this workspace mode.",
    );
    return validate(x.data);
  }
  return {
    read,
    write,
    backup,
    decode,
    validate,
    get temporary() {
      return temporary;
    },
  };
})();
if (typeof module !== "undefined") module.exports = { DB, fictional };
