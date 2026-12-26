const lessons = {
  Income:
    "Money you receive, like ₹800 of allowance. An expected payment stays separate until received.",
  Expenses:
    "Money spent on goods or services. A ₹120 lunch is an expense. Moving money between your own wallets is a transfer.",
  Savings:
    "Money kept for later. Earmarking ₹200 for books labels part of your balance without moving it.",
  "Net cash flow":
    "Received income minus expenses during a period. Receiving ₹800 and spending ₹120 gives ₹680 of positive cash flow.",
  "Recorded balance":
    "Opening amounts plus recorded inflows less outflows through today. A ₹500 opening and ₹680 net flow leave ₹1,180. Missing records can change the picture.",
  Budget:
    "A spending plan for a period. A ₹1,000 food limit with ₹800 spent leaves ₹200 before upcoming commitments.",
  Assets:
    "Things of value you own. A bicycle worth ₹3,000 is an asset. It is not monthly income.",
  Liabilities:
    "Amounts you owe. A ₹500 unpaid obligation counts until settled.",
  "Net worth":
    "Assets less liabilities at a point in time. ₹5,000 of assets and ₹500 owed give ₹4,500 of net worth.",
  Inflation:
    "A broad rise in prices over time. If the same basket costs ₹105 instead of ₹100, it costs 5% more.",
  Interest:
    "The cost or earnings associated with using money over time. At 5% simple annual interest, ₹100 produces ₹5 over one year.",
  "Fixed and variable costs":
    "Fixed costs stay predictable, such as ₹500 monthly Wi-Fi. Variable costs like groceries change with usage.",
  "Emergency fund":
    "A reserve for unexpected costs, like a sudden repair. A known course fee belongs in your planned expenses.",
  Buffer:
    "An amount left out of the monthly plan to absorb surprises. A ₹200 buffer reduces goal capacity by ₹200.",
  "Digital safety":
    "Never share PINs, passwords or one-time codes. Verify requests independently. Use sanitized descriptions and keep exported backups private.",
};
const questions = [
  "Summarize my month",
  "What category changed most?",
  "Which bills are coming?",
  "Why is my forecast negative?",
  "Can my plan cover all goals?",
  "What if expenses rise by ₹500?",
];
function answer(q, s, m, now = F.today()) {
  const {
      plan,
      actual,
      shift,
      forecast,
      schedule,
      fmt,
      sum,
      money,
      days,
      scenario,
    } = F,
    p = plan(s, m, now),
    f = forecast(s, now),
    t = q.toLowerCase();
  if (/what if|what happens|increase|decrease|₹/.test(t)) {
    let value = t.match(/\d[\d,.]*/g);
    if (value?.length !== 1)
      return "Give one change, for example “Expenses rise by ₹500”.";
    let kind = /income|receipt/.test(t) ? "Income" : "Expense",
      delta =
        money(value[0]) *
        (/less|drop|decreas|lower|fall|reduc|cut|minus/.test(t) ? -1 : 1),
      v = scenario(s, m, kind, delta, now);
    return `${kind} change of ${fmt(delta)} in ${m}. Estimated income ${fmt(v.estimate)}, expenses ${fmt(v.projected)}, buffer ${fmt(p.buffer)}. Before goals ${fmt(p.capacity)} becomes ${fmt(v.capacity)}. Unfunded goal need becomes ${fmt(v.gap)}. Received income and spending commitments stay protected.`;
  }
  if (/category|changed|most/.test(t)) {
    let prev = actual(s, shift(m + "-01", -1).slice(0, 7));
    if (!prev.expense || !p.expense)
      return "I need expenses in both the selected and previous month to compare categories.";
    let x = p.rows
      .map((r) => ({
        ...r,
        old: sum(
          prev.tx.filter((t) => t.type === "Expense" && t.cat === r.cat),
        ),
      }))
      .sort((a, b) => Math.abs(b.spent - b.old) - Math.abs(a.spent - a.old))[0];
    return `${x.cat} had the largest absolute change. Previous month ${fmt(x.old)}, selected month ${fmt(x.spent)}, difference ${fmt(x.spent - x.old)}. Partial months can distort the comparison.`;
  }
  if (/bill|coming|due|upcoming/.test(t))
    return (
      schedule(s, now, days(now, 29))
        .filter((e) => e.type === "Expense")
        .map(
          (e) =>
            `${e.date} · ${e.name} · ${fmt(e.amount)} ${e.hyp ? "(possible repeat)" : e.date < now ? "(overdue)" : ""}`,
        )
        .join("\n") || "No open bills recorded in the next 30 days."
    );
  if (/forecast|negative|run out/.test(t)) {
    let events = f.rows
      .filter((r) => !f.first || r.date <= f.first.date)
      .flatMap((r) => r.items);
    return (
      (f.first
        ? `First negative close on ${f.first.date} at ${fmt(f.first.bal)}.`
        : "No negative close in the 30-day schedule.") +
      ` Opening ${fmt(f.opening)}. Through that point, expected receipts ${fmt(sum(events.filter((e) => e.type === "Income")))} and bills ${fmt(sum(events.filter((e) => e.type === "Expense")))}. ${events.map((e) => e.name).join(", ")}. Unknown spending is excluded.`
    );
  }
  if (/goal|cover|plan|budget|save/.test(t))
    return `Estimated income ${fmt(p.estimate)} less ${fmt(p.projected)} projected costs and ${fmt(p.buffer)} buffer leaves ${fmt(p.capacity)} before goals. ${p.goals.length ? `Monthly need ${fmt(p.need)}, unfunded ${fmt(p.gap)}.\n` + p.goals.map((g) => g.name + " · " + fmt(g.grant) + " of " + fmt(g.need)).join("\n") : "No goals set."} Missing costs could lower capacity.`;
  if (/month|summary|summar|income|spent|balance|cash flow/.test(t))
    return `${m} · ${p.tx.length} records. Received ${fmt(p.income)} less expenses ${fmt(p.expense)} gives ${fmt(p.net)} net. Internal transfers cancel. Recorded balance today ${fmt(p.balance)} including opening amounts. Only entered records count.`;
  return "Choose one of the questions above. I can check recorded activity, plans and upcoming dates locally.";
}
