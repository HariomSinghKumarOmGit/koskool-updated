import crypto from 'crypto';

export interface AdminCredential {
  slot: number;
  id: string;
  pin: string;
}

function normalizeDigits(raw: string | undefined): string {
  return (raw || '').replace(/\D/g, '');
}

export function getConfiguredAdmins(): AdminCredential[] {
  const admins: AdminCredential[] = [];

  for (let slot = 1; slot <= 2; slot++) {
    const id = normalizeDigits(process.env[`ADMIN_${slot}_ID`]);
    const pin = normalizeDigits(process.env[`ADMIN_${slot}_PIN`]);
    if (id.length === 10 && pin.length === 6) {
      admins.push({ slot, id, pin });
    }
  }

  return admins;
}

export function findAdminById(rawInput: string): AdminCredential | null {
  const digits = normalizeDigits(rawInput);
  if (!digits) return null;
  return getConfiguredAdmins().find((admin) => admin.id === digits) || null;
}

export function verifyAdminPin(adminId: string, enteredPin: string): AdminCredential | null {
  const admin = findAdminById(adminId);
  if (!admin) return null;

  const pinDigits = normalizeDigits(enteredPin);
  const bufA = Buffer.from(pinDigits, 'utf8');
  const bufB = Buffer.from(admin.pin, 'utf8');
  if (bufA.length !== bufB.length) return null;
  return crypto.timingSafeEqual(bufA, bufB) ? admin : null;
}
