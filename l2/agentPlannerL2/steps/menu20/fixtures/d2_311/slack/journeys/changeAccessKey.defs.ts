/// <mls fileReference="_102047_/l4/slack/journeys/changeAccessKey.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const changeAccessKeyJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "changeAccessKey",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Change the Access Key",
    "goal": "Replace the bot’s Slack access key without saving an invalid replacement.",
    "icon": "key-round",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findBotForKeyChange",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the Slack bot",
        "description": "Use the bot already in view or open it from the module.",
        "icon": "search"
      },
      {
        "stepId": "replaceAccessKey",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "update",
        "title": "Confirm access key change",
        "description": "Enter the replacement key and confirm the change after the warning that a wrong key stops the bot, so the replacement is saved only if Slack validates it.",
        "icon": "key-round"
      }
    ],
    "outcome": {
      "statement": "The bot’s access key changes only after Slack validates the replacement.",
      "evidence": [
        "After successful validation, the replacement is saved and stays hidden unless the admin requests to see it.",
        "If Slack rejects the replacement, its reason is shown and the previous key stays in place."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ChangeAccessKeyJourneyType = typeof changeAccessKeyJourney;

export default changeAccessKeyJourney;
