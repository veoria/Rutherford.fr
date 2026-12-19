import type { Company } from './model';

type Partner = 'distributor' | 'reseller' | 'other';
type Role = Partner | 'end' | 'review';
export type Channel = {
  role: Role;
  distributor: string;
  distributorOffice: string;
  reseller: string;
  endCustomer: string;
  channelNote: string;
};
export type ChannelOrg = {
  id: number;
  name: string;
  labels: string[];
  parent: number | null;
  country: string;
  brands: Set<Company>;
  wins: Set<Company>;
  outside: boolean;
};
type Scope = Company | 'U';

const xr = (name: string) => /^x[\s‐‑–-]*rite(?:$|[\s.,/-])/i.test(name.trim());
const xrEmail = (email: string) => /@(?:[\w-]+\.)*xrite\.com$/i.test(email);
const team = (name: string) =>
  /^(?:rutherford(?:\.fr| industries graphiques)?|veoria(?:\.fr)?|studio de la roche)$/i.test(name);
const partner = (labels: string[], name = ''): Partner | undefined => {
  if (xr(name) || labels.some((s) => /^distributor$/i.test(s))) return 'distributor';
  if (labels.some((s) => /^reseller$/i.test(s))) return 'reseller';
  if (team(name) || labels.some((s) => /^oem$/i.test(s))) return 'other';
};
const blank = (role: Role, channelNote = ''): Channel => ({
  role,
  distributor: '',
  distributorOffice: '',
  reseller: '',
  endCustomer: '',
  channelNote,
});
const asDistributor = (channel: Channel, org: ChannelOrg) => {
  const group = xr(org.name) ? 'X-Rite' : org.name;
  channel.distributor = group;
  channel.distributorOffice = group !== org.name ? org.name : '';
};

// Pipedrive stores an upstream organisation ID in Distributor. Its actual
// role comes from the linked record, never the field name or the form author.
export function channelGraph(orgs: Map<number, ChannelOrg>) {
  const referenced = new Set<number>();
  const southAfrica = [];
  for (const o of orgs.values()) {
    if (o.parent && o.parent !== o.id) referenced.add(o.parent);
    if (/^digital view$/i.test(o.name) && partner(o.labels, o.name) === 'reseller') southAfrica.push(o);
  }
  const digitalView = southAfrica.length === 1 ? southAfrica[0] : undefined;
  function channel(oid: number | null, b: Scope): Channel {
    const o = oid ? orgs.get(oid) : undefined;
    if (!o?.name) return blank('review', 'Organisation du contact à vérifier.');
    const own = partner(o.labels, o.name);
    const shared = o.brands.size > 1 || o.outside;
    const knownCustomer =
      (b !== 'U' && o.wins.has(b)) || (!shared && o.labels.some((s) => /^customer$/i.test(s)));
    const role = own || (knownCustomer && !referenced.has(o.id) ? 'end' : 'review');
    const card = blank(role);
    if (own === 'distributor') {
      asDistributor(card, o);
      return card;
    }
    if (own === 'other') return card;
    if (own === 'reseller') card.reseller = o.name;
    if (role === 'end') card.endCustomer = o.name;
    const notes: string[] = [];
    if (role === 'review')
      notes.push(
        referenced.has(o.id)
          ? 'Intermédiaire référencé, rôle à vérifier.'
          : 'Statut de client final à confirmer.',
      );
    // No global relationship is replicated between unrelated pipelines.
    const visible = (p: ChannelOrg) => !p.outside && (b === 'U' || !p.brands.size || p.brands.has(b));
    const seen = new Set([o.id]);
    function upstream(from: ChannelOrg) {
      if (!from.parent) return;
      const p = orgs.get(from.parent);
      if (!p || !p.name || seen.has(p.id) || !visible(p)) {
        notes.push('Rattachement Pipedrive à vérifier.');
        return;
      }
      seen.add(p.id);
      return p;
    }
    if (o.parent && (shared || (b !== 'U' && o.brands.size && !o.brands.has(b)))) {
      notes.push('Circuit à confirmer pour cette société.');
    } else {
      const first = upstream(o);
      const firstRole = first && partner(first.labels, first.name);
      let reseller: ChannelOrg | undefined;
      if (first && firstRole === 'distributor') asDistributor(card, first);
      else if (first && firstRole === 'reseller' && !own) reseller = first;
      else if (first) notes.push('Rôle de l’intermédiaire à vérifier.');
      const za = /^(south africa|afrique du sud|za)$/i.test(o.country);
      if (b === 'R' && !shared && za && role === 'end' && digitalView && visible(digitalView)) {
        if (!o.parent || firstRole === 'distributor') {
          reseller = digitalView;
          notes.push('Digital View selon la règle Rutherford pour l’Afrique du Sud.');
        } else if (reseller && reseller.id !== digitalView.id) {
          notes.push('Le revendeur indiqué diffère de la règle Afrique du Sud. À vérifier.');
          reseller = undefined;
        }
      }
      if (reseller) {
        card.reseller = reseller.name;
        if (!card.distributor) {
          const second = upstream(reseller);
          if (second && partner(second.labels, second.name) === 'distributor') asDistributor(card, second);
          else if (second) notes.push('Distributeur à vérifier.');
        }
      }
    }
    card.channelNote = notes.join(' ');
    return card;
  }

  function contact(oid: number | null, b: Scope, labels: string[], email: string): Channel {
    const orgCard = channel(oid, b);
    // A distributor can submit a validation for a printer. That person's
    // address must never appear as an end customer's address.
    if (xrEmail(email)) {
      if (orgCard.role === 'distributor' && orgCard.distributor === 'X-Rite') return orgCard;
      return {
        ...blank('distributor', 'Adresse X-Rite. Vérifier l’organisation associée.'),
        distributor: 'X-Rite',
      };
    }
    if (/@(?:rutherford\.fr|veoria\.fr|studiodelaroche\.fr)$/i.test(email))
      return blank('other', 'Adresse de l’équipe.');
    const explicit = partner(labels);
    if (explicit && orgCard.role !== explicit) {
      if (orgCard.role === 'distributor' && orgCard.distributor === 'X-Rite') return orgCard;
      return blank(
        explicit,
        'Le rôle de la personne diffère de celui de l’organisation. Rattachement à vérifier.',
      );
    }
    return orgCard;
  }
  return { channel, contact };
}
