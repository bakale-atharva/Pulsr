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
import type * as lib_auth from "../lib/auth.js";
import type * as lib_validators from "../lib/validators.js";
import type * as meals from "../meals.js";
import type * as nutrition from "../nutrition.js";
import type * as profiles from "../profiles.js";
import type * as recipes from "../recipes.js";
import type * as sleep from "../sleep.js";
import type * as today from "../today.js";
import type * as training from "../training.js";
import type * as vitals from "../vitals.js";
import type * as water from "../water.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  "lib/auth": typeof lib_auth;
  "lib/validators": typeof lib_validators;
  meals: typeof meals;
  nutrition: typeof nutrition;
  profiles: typeof profiles;
  recipes: typeof recipes;
  sleep: typeof sleep;
  today: typeof today;
  training: typeof training;
  vitals: typeof vitals;
  water: typeof water;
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
