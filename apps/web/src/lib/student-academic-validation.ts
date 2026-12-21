export function isValidAngkatan(value: string, currentYear = new Date().getFullYear()): boolean {
  return /^[0-9]{4}$/.test(value) && Number(value) >= 2000 && Number(value) <= currentYear + 1;
}

export function angkatanValidationMessage(): string {
  return `Angkatan harus tepat 4 angka, dari 2000 sampai ${new Date().getFullYear() + 1}.`;
}
