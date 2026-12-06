import { z } from "zod";
import {
  normalizeIranianPhone,
  normalizeIranianPostalCode,
  normalizePersianText,
} from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import { AuthorizationError } from "@/server/modules/rbac/policy";

export const addressInputSchema = z.object({
  title: z.string().min(2).max(80),
  recipientName: z.string().min(2).max(150),
  recipientPhone: z
    .string()
    .transform((v) => normalizeIranianPhone(v))
    .refine((v): v is string => v !== null, "شماره موبایل گیرنده معتبر نیست."),
  province: z.string().min(2).max(80),
  city: z.string().min(2).max(80),
  postalCode: z
    .string()
    .transform((v) => normalizeIranianPostalCode(v))
    .refine((v): v is string => v !== null, "کدپستی ۱۰ رقمی معتبر نیست."),
  fullAddress: z.string().min(8).max(500),
  plaque: z.string().max(20).nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  isDefault: z.boolean().default(false),
});

export async function listUserAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}

export async function getOwnedAddressOrThrow(
  userId: string,
  addressId: string,
) {
  const address = await prisma.address.findUnique({
    where: { id: addressId },
  });
  if (!address || address.userId !== userId) {
    throw new AuthorizationError(403, "دسترسی به این نشانی مجاز نیست.");
  }
  return address;
}

export async function createUserAddress(
  userId: string,
  input: z.infer<typeof addressInputSchema>,
) {
  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }
    return tx.address.create({
      data: {
        userId,
        title: normalizePersianText(input.title),
        recipientName: normalizePersianText(input.recipientName),
        recipientPhone: input.recipientPhone,
        province: normalizePersianText(input.province),
        city: normalizePersianText(input.city),
        postalCode: input.postalCode,
        fullAddress: normalizePersianText(input.fullAddress),
        plaque: input.plaque?.trim() || null,
        unit: input.unit?.trim() || null,
        isDefault: input.isDefault,
      },
    });
  });
}

export async function deleteOwnedAddress(
  userId: string,
  addressId: string,
): Promise<void> {
  await getOwnedAddressOrThrow(userId, addressId);
  await prisma.address.delete({ where: { id: addressId } });
}
