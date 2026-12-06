import admin from "./fa/admin.json";
import auth from "./fa/auth.json";
import catalog from "./fa/catalog.json";
import checkout from "./fa/checkout.json";
import common from "./fa/common.json";
import storefront from "./fa/storefront.json";
import validation from "./fa/validation.json";

export const faDictionary = {
  common,
  storefront,
  admin,
  auth,
  catalog,
  checkout,
  validation,
} as const;

export type FaDictionary = typeof faDictionary;

export function getDictionary(): FaDictionary {
  return faDictionary;
}
