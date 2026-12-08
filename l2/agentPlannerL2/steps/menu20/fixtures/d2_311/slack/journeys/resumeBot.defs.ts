/// <mls fileReference="_102047_/l4/slack/journeys/resumeBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const resumeBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "resumeBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Resume the Bot",
    "goal": "Restore message delivery after the bot has been paused by the admin or collab-messages.",
    "icon": "play",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findPausedBot",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the paused bot",
        "description": "Use the paused bot already in view or open it from the module.",
        "icon": "search"
      },
      {
        "stepId": "resumeDelivery",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "transition",
        "transitionRef": "resumeBot",
        "title": "Resume message delivery",
        "description": "Resume the paused bot so it can carry eligible messages again.",
        "icon": "play"
      }
    ],
    "outcome": {
      "statement": "The bot is active again and can carry messages for open conversations.",
      "evidence": [
        "The bot shows Active.",
        "A pause no longer prevents delivery to or from open conversations."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ResumeBotJourneyType = typeof resumeBotJourney;

export default resumeBotJourney;
