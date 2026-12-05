import type { Tx } from "@/db";
import { localDate } from "@/lib/dates";
import { Decimal, roundMoney, toMoney } from "@/lib/money";
import {
  saveCashAccount,
  saveCounterparty,
  saveCurrency,
  saveEmployee,
  savePriceCategory,
  saveProduct,
  saveUnit,
  saveWarehouse,
  setProductPrice,
} from "@/server/catalogs";
import { saveSettings } from "@/server/settings";
import { SEED_TIME_ZONE, businessDay } from "./calendar";
import { random } from "./random";

type UnitName = "шт" | "кг" | "уп" | "м";

const productNames: [string, UnitName][] = [
  ["Фарба акрилова біла 1 л", "шт"],
  ["Фарба акрилова біла 5 л", "шт"],
  ["Ґрунтовка глибокопроникна 5 л", "шт"],
  ["Шпаклівка фінішна 5 кг", "шт"],
  ["Шпаклівка стартова 25 кг", "шт"],
  ["Клей для плитки 25 кг", "шт"],
  ["Затирка для швів сіра 2 кг", "шт"],
  ["Герметик силіконовий прозорий", "шт"],
  ["Піна монтажна 750 мл", "шт"],
  ["Валик малярний 18 см", "шт"],
  ["Пензель плаский 50 мм", "шт"],
  ["Шпатель 100 мм", "шт"],
  ["Стрічка малярна 48 мм", "шт"],
  ["Плівка захисна 4×5 м", "шт"],
  ["Рукавиці робочі", "уп"],
  ["Саморізи по дереву 3,5×35", "уп"],
  ["Дюбелі 6×40", "уп"],
  ["Цвяхи будівельні 50 мм", "кг"],
  ["Кутник монтажний", "шт"],
  ["Петля дверна 100 мм", "шт"],
  ["Ручка дверна", "шт"],
  ["Замок врізний", "шт"],
  ["Кабель мідний 3×2,5", "м"],
  ["Розетка подвійна", "шт"],
  ["Вимикач одноклавішний", "шт"],
  ["Лампа світлодіодна 10 Вт", "шт"],
  ["Подовжувач 5 м", "шт"],
  ["Ізострічка синя", "шт"],
  ["Кран кульовий 1/2", "шт"],
  ["Змішувач для кухні", "шт"],
  ["Сифон для мийки", "шт"],
  ["Шланг для душу 1,5 м", "шт"],
  ["Труба поліпропіленова 20 мм", "м"],
  ["Коліно поліпропіленове 20 мм", "шт"],
  ["Відро будівельне 12 л", "шт"],
  ["Мішки для сміття 120 л", "уп"],
  ["Губка для миття", "уп"],
  ["Засіб для миття скла", "шт"],
  ["Серветки з мікрофібри", "уп"],
  ["Сіль таблетована", "кг"],
];

const customerNames = [
  "Будцентр Схід",
  "Майстерня ремонту",
  "Дім і затишок",
  "Оселя Плюс",
  "Склад-Сервіс",
  "Ремонт під ключ",
  "Господар",
  "Новий дім",
];

const supplierNames = ["Постачальник Захід", "Оптторг Польща", "Будопт", "Електроопт"];

export interface PriceCategories {
  poland: string;
  purchase: string;
  wholesale: string;
  retail: string;
}

export interface Catalog {
  warehouses: string[];
  cashAccountId: string;
  employees: string[];
  categories: PriceCategories;
  products: string[];
  defaultCustomer: string;
  customers: { id: string; creditDays: number | null }[];
  suppliers: string[];
}

/** Creates all catalogs and settings of a new test organization. */
export async function createCatalog(tx: Tx): Promise<Catalog> {
  const usd = await saveCurrency(tx, { code: "USD", name: "Долар США", shortName: "дол." });
  const pln = await saveCurrency(tx, { code: "PLN", name: "Польський злотий", shortName: "зл." });
  await saveCurrency(tx, { code: "UAH", name: "Українська гривня", shortName: "грн" });

  const units = new Map<UnitName, string>();
  for (const name of ["шт", "кг", "уп", "м"] as const) {
    units.set(name, await saveUnit(tx, { name, isDefault: name === "шт" }));
  }

  const warehouses: string[] = [];
  for (const name of ["Основний склад", "Склад 2", "Магазин", "Резервний склад"]) {
    warehouses.push(await saveWarehouse(tx, { name }));
  }

  const cashAccountId = await saveCashAccount(tx, { name: "Каса", currencyId: usd });
  const employees = [
    await saveEmployee(tx, { name: "Олена Коваль" }),
    await saveEmployee(tx, { name: "Петро Мельник" }),
  ];

  const categories: PriceCategories = {
    poland: await savePriceCategory(tx, { name: "poland", currencyId: pln, sortOrder: 0 }),
    purchase: await savePriceCategory(tx, { name: "вхідна", currencyId: usd, sortOrder: 1 }),
    wholesale: await savePriceCategory(tx, { name: "гуртова", currencyId: usd, sortOrder: 2 }),
    retail: await savePriceCategory(tx, { name: "роздрібна", currencyId: usd, sortOrder: 3 }),
  };

  const products = await createProducts(tx, units, categories);
  const { defaultCustomer, customers, suppliers } = await createCounterparties(tx, categories);

  await saveSettings(tx, {
    legalName: "ФОП Тестовий Підприємець",
    baseCurrencyId: usd,
    costMethod: "fifo",
    defaultCustomerId: defaultCustomer,
    defaultWarehouseId: warehouses[0],
    defaultCashAccountId: cashAccountId,
    defaultSalePriceCategoryId: categories.wholesale,
    defaultReleasedById: employees[0],
    timeZone: SEED_TIME_ZONE,
  });

  return { warehouses, cashAccountId, employees, categories, products, defaultCustomer, customers, suppliers };
}

/** Products with prices in every category. About a third of them change price once or twice. */
async function createProducts(tx: Tx, units: Map<UnitName, string>, categories: PriceCategories): Promise<string[]> {
  const productIds: string[] = [];

  for (const [name, unit] of productNames) {
    const productId = await saveProduct(tx, { name, unitId: units.get(unit) ?? "" });
    productIds.push(productId);

    let cost = new Decimal(random.int(20, 800)).div(20);
    const priceChangeDays = [0, ...(random.chance(0.35) ? [30] : []), ...(random.chance(0.25) ? [55] : [])];

    for (const day of priceChangeDays) {
      if (day > 0) cost = roundMoney(cost.times(1 + random.int(-10, 12) / 100));
      await setPrices(tx, productId, categories, cost, localDate(businessDay(day), SEED_TIME_ZONE));
    }
  }

  return productIds;
}

async function setPrices(tx: Tx, productId: string, categories: PriceCategories, cost: Decimal, validFrom: string) {
  const prices: [string, Decimal][] = [
    [categories.poland, cost.times(3.6)],
    [categories.purchase, cost],
    [categories.wholesale, cost.times(1.25)],
    [categories.retail, cost.times(1.45)],
  ];

  for (const [priceCategoryId, price] of prices) {
    await setProductPrice(tx, { productId, priceCategoryId, validFrom, price: toMoney(price) });
  }
}

/** The default customer, 8 customers (the first two buy on credit) and 4 suppliers. */
async function createCounterparties(tx: Tx, categories: PriceCategories) {
  const defaultCustomer = await saveCounterparty(tx, {
    name: "Стандартний покупець",
    kind: "person",
    isSupplier: false,
    customerPriceCategoryId: categories.retail,
  });

  const customers: Catalog["customers"] = [];
  for (const [index, name] of customerNames.entries()) {
    const creditDays = [14, 30][index] ?? null;
    const id = await saveCounterparty(tx, {
      name,
      isSupplier: false,
      phone: `+380 00 000 00 ${String(index + 10)}`,
      customerPriceCategoryId: categories.wholesale,
      creditDays,
    });
    customers.push({ id, creditDays });
  }

  const suppliers: string[] = [];
  for (const name of supplierNames) {
    suppliers.push(
      await saveCounterparty(tx, { name, isCustomer: false, supplierPriceCategoryId: categories.purchase }),
    );
  }

  return { defaultCustomer, customers, suppliers };
}
