const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp } = require("../server/app");

test("caixa automatico: fecha a meia-noite se esquecido aberto do dia anterior", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-cash-"));
  const dbFile = path.join(dataDir, "db.json");

  // Cria um estado inicial com caixa aberto ontem
  const initialDb = {
    version: 2,
    users: [{ id: "u-admin", name: "admin", role: "admin", passwordHash: "x", active: true }],
    cashShifts: [{
      id: "shift-ontem",
      openedAt: "2026-11-18T10:00:00.000Z",
      openedBy: "atendente",
      openingCents: 5000, // R$ 50,00
      closedAt: null,
      closedBy: null,
      closingExpectedCents: null,
      closingCountedCents: null
    }],
    payments: [
      { id: "p1", shiftId: "shift-ontem", method: "cash", amountCents: 2500 } // + R$ 25,00
    ],
    cashAdjustments: [
      { id: "a1", shiftId: "shift-ontem", direction: "out", amountCents: 1000 } // - R$ 10,00
    ]
  };
  fs.writeFileSync(dbFile, JSON.stringify(initialDb), "utf8");

  const server = createApp({ dataDir });
  assert.equal(typeof server.autoCashShiftDue, "function");

  // Simula meia-noite do dia 19/11/2026 (00:05 da manhã)
  const midnightDate = new Date("2026-11-19T03:05:00.000Z"); // 00:05 em São Paulo (UTC-3)
  server.autoCashShiftDue(midnightDate);

  const updatedDb = JSON.parse(fs.readFileSync(dbFile, "utf8"));
  const closedShift = updatedDb.cashShifts.find(s => s.id === "shift-ontem");

  assert.notEqual(closedShift.closedAt, null, "Caixa de ontem deve ter sido fechado");
  assert.equal(closedShift.closedBy, "Sistema (automático)");
  assert.equal(closedShift.autoClosed, true);
  // 5000 + 2500 - 1000 = 6500 (R$ 65,00)
  assert.equal(closedShift.closingExpectedCents, 6500);
  assert.equal(closedShift.closingCountedCents, 6500);

  server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test("caixa automatico: abre as 9h da manha com o saldo do fechamento anterior", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lanhouse-cash-"));
  const dbFile = path.join(dataDir, "db.json");

  // Caixa de ontem fechado com R$ 65,00 (6500 centavos)
  const initialDb = {
    version: 2,
    users: [{ id: "u-admin", name: "admin", role: "admin", passwordHash: "x", active: true }],
    cashShifts: [{
      id: "shift-ontem",
      openedAt: "2026-11-18T10:00:00.000Z",
      openedBy: "atendente",
      openingCents: 5000,
      closedAt: "2026-11-19T00:00:00.000Z",
      closedBy: "Sistema (automático)",
      closingExpectedCents: 6500,
      closingCountedCents: 6500
    }]
  };
  fs.writeFileSync(dbFile, JSON.stringify(initialDb), "utf8");

  const server = createApp({ dataDir });

  // Simula 09:05 da manhã do dia 19/11/2026 (12:05 UTC)
  const nineAmDate = new Date("2026-11-19T12:05:00.000Z");
  server.autoCashShiftDue(nineAmDate);

  const updatedDb = JSON.parse(fs.readFileSync(dbFile, "utf8"));
  assert.equal(updatedDb.cashShifts.length, 2, "Novo turno deve ter sido criado");

  const activeShift = updatedDb.cashShifts[0];
  assert.equal(activeShift.closedAt, null, "Novo turno deve estar aberto");
  assert.equal(activeShift.openedBy, "Sistema (automático)");
  assert.equal(activeShift.autoOpened, true);
  assert.equal(activeShift.openingCents, 6500, "Fundo de troco inicial deve ser o saldo do fechamento anterior");

  // Chamada repetida no mesmo dia não pode abrir duplicado
  server.autoCashShiftDue(nineAmDate);
  const reloadedDb = JSON.parse(fs.readFileSync(dbFile, "utf8"));
  assert.equal(reloadedDb.cashShifts.length, 2, "Não pode duplicar a abertura no mesmo dia");

  server.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});
