import admin from "./fa/admin.json";
import common from "./fa/common.json";
import storefront from "./fa/storefront.json";
import validation from "./fa/validation.json";

export const faDictionary = {
  common,
  storefront,
  admin,
  validation,
} as const;

export type FaDictionary = typeof faDictionary;

export function getDictionary(): FaDictionary {
  return faDictionary;
}
