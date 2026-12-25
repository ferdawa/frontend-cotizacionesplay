import { nextAlerts } from "./Notifications";
import { launch } from "./Market";

test("no repite el aviso de objetivo y avisa si baja otra vez", () => {
  const item = { game: { id: 3 }, target: 40000, favorite: true };
  const run = (price, previous) => nextAlerts([{ ...item, offer: { price } }], previous);
  const first = run(50000, {});
  expect(first.alerts).toHaveLength(0);
  const drop = run(45000, first.seen);
  expect(drop.alerts[0].reached).toBe(false);
  const reached = run(40000, drop.seen);
  expect(reached.alerts[0].reached).toBe(true);
  expect(run(40000, reached.seen).alerts).toHaveLength(0);
  expect(run(39000, reached.seen).alerts).toHaveLength(1);
});

test("las preventas vencen tras su fecha de estreno", () => {
  const game = { releaseDate: "2027-04-12", preorder: true };
  expect(launch(game, [], "2027-04-11")).toMatch(/Preventa/);
  expect(launch(game, [], "2027-04-12")).toMatch(/hoy/);
  expect(launch(game, [], "2027-04-13")).toBeNull();
  expect(launch({}, [{ name: "Pre-venta PS5" }])).toMatch(/Sin fecha/);
});
