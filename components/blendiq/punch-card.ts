import { dollars } from "./finance-month";

/**
 * The punch card in the demo. Keep the words the same as the app's `punch_card_models.dart`, and the
 * math the same as its database's `use_reward` and `count_visit`.
 */
export type Reward = { kind: "free_service" } | { kind: "percent_off" | "amount_off"; value: number };
export type PunchCard = {
  name: string;
  /** How many visits fill it. The reward is for the one after. */
  punches: number;
  reward: Reward;
  /** The services that count. None is any visit. */
  services: readonly string[];
};

export const rewards: Reward[] = [{ kind: "free_service" }, { kind: "percent_off", value: 50 }, { kind: "amount_off", value: 15 }];

/** "Free service", "50% off" or "$15 off". */
export const rewardLabel = (reward: Reward) =>
  reward.kind === "free_service" ? "Free service"
    : reward.kind === "percent_off" ? `${reward.value}% off`
    : `${dollars(reward.value).replace(/\.00$/, "")} off`;

const takes = ({ punches, services }: PunchCard) =>
  `${punches} ${services.length ? `${new Intl.ListFormat("en-US", { type: "disjunction" }).format(services)} visits` : "visits"}`;

/** What it takes, under the reward. */
export const conditionOf = (card: PunchCard) => `After ${takes(card)}`;

/** The whole offer, as the booking page says it. */
export const offerOf = (card: PunchCard) =>
  `After ${takes(card)}, get ${card.reward.kind === "free_service" ? "a free service" : rewardLabel(card.reward)}.`;

/** What a full card takes off a visit, never more than it costs. */
export const discountOn = (price: number, reward: Reward) =>
  Math.round(100 * Math.min(price, reward.kind === "free_service" ? price
    : reward.kind === "percent_off" ? (price * reward.value) / 100
    : reward.value)) / 100;

/** The punches after a checkout. The visit a reward is used on doesn't start the next card. */
export const punchesAfter = (balance: number, card: PunchCard, isRewardUsed: boolean) =>
  isRewardUsed ? balance - card.punches : balance + 1;

export const blowoutCard: PunchCard = { name: "Blowout card", punches: 9, reward: rewards[0], services: ["Blowout"] };
