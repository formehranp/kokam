import admin from "./fa/admin.json";
import auth from "./fa/auth.json";
import common from "./fa/common.json";
import storefront from "./fa/storefront.json";
import validation from "./fa/validation.json";

export const faDictionary = {
  common,
  storefront,
  admin,
  auth,
  validation,
} as const;

export type FaDictionary = typeof faDictionary;

export function getDictionary(): FaDictionary {
  return faDictionary;
}
