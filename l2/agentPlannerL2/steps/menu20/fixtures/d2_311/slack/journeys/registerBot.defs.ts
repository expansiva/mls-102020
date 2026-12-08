/// <mls fileReference="_102047_/l4/slack/journeys/registerBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const registerBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "registerBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Register the Slack Bot",
    "goal": "Register the company’s Slack bot and select the agent that will answer its direct messages.",
    "icon": "bot",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "readSetupGuide",
        "kind": "inspect",
        "entity": "SlackBot",
        "title": "Read Slack setup guide",
        "description": "Review how to create and install the app in Slack, grant chat:write, im:history and users:read, enable writing in the app’s Messages tab, enter the signing secret in the platform’s outside-systems configuration before copying its delivery address into Slack, subscribe to message.im, and find the access key.",
        "icon": "book-open"
      },
      {
        "stepId": "findAnsweringAgent",
        "kind": "locate",
        "entity": "Agent",
        "title": "Find an answering agent",
        "description": "Find the agent that should answer the bot’s direct messages among the company’s collab-messages agents.",
        "icon": "search"
      },
      {
        "stepId": "createBot",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "create",
        "title": "Register Slack bot",
        "description": "Enter the bot name and Slack access key, select the answering agent, and register the bot if the company has no bot that is not deactivated.",
        "icon": "plus"
      }
    ],
    "outcome": {
      "statement": "The company’s bot is registered for employee conversations and is ready to be checked and activated.",
      "evidence": [
        "The bot name and answering agent are visible, and the bot is marked Not configured.",
        "The access key is hidden unless the admin asks to reveal it.",
        "If a non-deactivated bot already exists, registration is refused and no second bot is added."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type RegisterBotJourneyType = typeof registerBotJourney;

export default registerBotJourney;
