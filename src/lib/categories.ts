export interface Category {
  id: string;
  label: string;
  emoji: string;
}

export const CATEGORIES: Category[] = [
  { id: 'groceries', label: 'Groceries', emoji: '🛒' },
  { id: 'dining', label: 'Eating out', emoji: '🍔' },
  { id: 'transport', label: 'Transport', emoji: '🚌' },
  { id: 'rent', label: 'Rent', emoji: '🏠' },
  { id: 'utilities', label: 'Utilities', emoji: '💡' },
  { id: 'phone_internet', label: 'Phone & internet', emoji: '📱' },
  { id: 'subscriptions', label: 'Subscriptions', emoji: '🔁' },
  { id: 'health', label: 'Health', emoji: '💊' },
  { id: 'clothing', label: 'Clothing', emoji: '👕' },
  { id: 'entertainment', label: 'Fun', emoji: '🎮' },
  { id: 'education', label: 'Education', emoji: '📚' },
  { id: 'family', label: 'Family', emoji: '👪' },
  { id: 'friends', label: 'Friends', emoji: '🤝' },
  { id: 'gifts', label: 'Gifts', emoji: '🎁' },
  { id: 'travel', label: 'Travel', emoji: '✈️' },
  { id: 'debt_payment', label: 'Debt payment', emoji: '💳' },
  { id: 'insurance', label: 'Insurance', emoji: '🛡️' },
  { id: 'other', label: 'Other', emoji: '📦' },
];

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function categoryLabel(id: string): string {
  return byId.get(id)?.label ?? id;
}

export function categoryEmoji(id: string): string {
  return byId.get(id)?.emoji ?? '📦';
}

/** Sage-friendly colours for charts, cycled by rank. */
export const CHART_COLORS = ['#5f9e5a', '#8cc187', '#3f7a8c', '#c49c48', '#b5687a', '#7b6fb0', '#9aa39b', '#d0845a'];
