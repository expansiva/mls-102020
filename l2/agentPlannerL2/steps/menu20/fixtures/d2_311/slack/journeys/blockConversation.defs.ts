/// <mls fileReference="_102047_/l4/slack/journeys/blockConversation.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const blockConversationJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "blockConversation",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Block a Conversation",
    "goal": "Stop message delivery in a specific direct Slack conversation and record why.",
    "icon": "ban",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findOpenConversation",
        "kind": "locate",
        "entity": "SlackConversation",
        "title": "Find the open conversation",
        "description": "Use the open conversation already in view or select it from the conversations list.",
        "icon": "search"
      },
      {
        "stepId": "blockSelectedConversation",
        "kind": "act",
        "entity": "SlackConversation",
        "effect": "transition",
        "transitionRef": "blockConversation",
        "title": "Block the conversation",
        "description": "Enter a reason and block the selected conversation so messages in either direction are refused.",
        "icon": "ban"
      }
    ],
    "outcome": {
      "statement": "The selected conversation no longer carries messages until the admin unblocks it.",
      "evidence": [
        "The conversation is marked Blocked and shows who blocked it, when and why.",
        "Subsequent attempts refused because of the block appear in the audit with the reason."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type BlockConversationJourneyType = typeof blockConversationJourney;

export default blockConversationJourney;
