import { VOTING_TYPES } from "@/config/voting-types";

/**
 * The marketing header's two menus. Every item opens its own page. `icon` is a key into the header's icon set, and
 * `featured` are the two cards on the right of each panel, drawn in one of the public-page colors.
 */
export const menu = [
  {
    label: "Product",
    heading: "Everything in one place",
    items: [
      { href: "/#ballot", label: "Ballot", description: "Five ways to vote in one ballot.", icon: "ballot" },
      { href: "/#website", label: "Your website", description: "A page of your own for every vote.", icon: "globe" },
      { href: "/#run", label: "Dashboard", description: "Events, voters and turnout.", icon: "dashboard" },
      { href: "/security", label: "Security", description: "Sealed ballots and receipts.", icon: "shield" },
      { href: "/pricing", label: "Plans", description: "What each plan includes.", icon: "tag" },
    ],
    featured: [
      {
        href: "/#website",
        label: "A showcase, not only a form",
        description: "Candidates, photos and a countdown at an address you can share.",
        theme: "petrol",
      },
      {
        href: "/security",
        label: "A result you can stand behind",
        description: "One vote per person, sealed ballots and an activity log.",
        theme: "forest",
      },
    ],
  },
  {
    label: "Voting types",
    heading: "Start from the kind of vote you run",
    items: VOTING_TYPES.slice(0, 6).map((type) => ({
      href: `/voting-types/${type.slug}`,
      label: type.label,
      description: type.short,
      icon: type.icon,
    })),
    featured: VOTING_TYPES.slice(6, 8).map((type) => ({
      href: `/voting-types/${type.slug}`,
      label: type.label,
      description: type.short,
      theme: type.theme,
    })),
  },
];
