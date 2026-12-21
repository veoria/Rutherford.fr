const brands = { R: 'Rutherford', V: 'VEORIA' };
type Recipient = Partial<Record<'name' | 'firstName' | 'orgName' | 'country' | 'reseller' | 'distributor', string>>;

// Use the same values in the campaign preview and the assigned action.
// Leave missing placeholders visible so the user can complete them.
export function personalize(text: string, person: Recipient | null, brand: keyof typeof brands) {
  const values: Record<string, string | undefined> = {
    prenom: person?.firstName,
    nom: person?.name,
    organisation: person?.orgName,
    pays: person?.country,
    revendeur: person?.reseller,
    distributeur: person?.distributor,
    societe: brands[brand],
  };
  return String(text ?? '').replace(/\{\{(\w+)\}\}/g, (token, key) => {
    const value = Object.hasOwn(values, key) ? values[key] : undefined;
    return typeof value === 'string' && value.trim() ? value.trim() : token;
  });
}
