/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as admin from "../admin.js";
import type * as adminCatalog from "../adminCatalog.js";
import type * as adminOrders from "../adminOrders.js";
import type * as auth from "../auth.js";
import type * as catalog from "../catalog.js";
import type * as coupons from "../coupons.js";
import type * as finance from "../finance.js";
import type * as http from "../http.js";
import type * as inventory from "../inventory.js";
import type * as lib from "../lib.js";
import type * as orderFlow from "../orderFlow.js";
import type * as orders from "../orders.js";
import type * as readiness from "../readiness.js";
import type * as seed from "../seed.js";
import type * as suppliers from "../suppliers.js";
import type * as support from "../support.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  admin: typeof admin;
  adminCatalog: typeof adminCatalog;
  adminOrders: typeof adminOrders;
  auth: typeof auth;
  catalog: typeof catalog;
  coupons: typeof coupons;
  finance: typeof finance;
  http: typeof http;
  inventory: typeof inventory;
  lib: typeof lib;
  orderFlow: typeof orderFlow;
  orders: typeof orders;
  readiness: typeof readiness;
  seed: typeof seed;
  suppliers: typeof suppliers;
  support: typeof support;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
