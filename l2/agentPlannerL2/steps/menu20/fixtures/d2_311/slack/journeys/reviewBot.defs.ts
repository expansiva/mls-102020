/// <mls fileReference="_102047_/l4/slack/journeys/reviewBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const reviewBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "reviewBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Review Bot Status and Activity",
    "goal": "See the bot’s status and recent message activity, including refusals during a pause.",
    "icon": "activity",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findCompanyBot",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the company bot",
        "description": "Use the bot already in view or open the company’s Slack bot from the module.",
        "icon": "search"
      },
      {
        "stepId": "reviewBotStatus",
        "kind": "inspect",
        "entity": "SlackBot",
        "title": "Review bot status",
        "description": "Check the bot name, workspace, answering agent and current situation, including who paused it, when and why if it is paused.",
        "icon": "bot"
      },
      {
        "stepId": "reviewBotConversations",
        "kind": "inspect",
        "entity": "SlackConversation",
        "title": "Review bot conversations",
        "description": "Review the direct conversations associated with the bot.",
        "icon": "messages-square"
      },
      {
        "stepId": "reviewBotActivity",
        "kind": "inspect",
        "entity": "MessageAuditRecord",
        "title": "Review recent message activity",
        "description": "Review the bot’s latest audited messages and any attempts refused while it was paused.",
        "icon": "list"
      }
    ],
    "outcome": {
      "statement": "The admin can tell whether the bot is carrying messages and review its recent activity.",
      "evidence": [
        "The bot’s status, workspace, answering agent, conversations and recent message results are visible.",
        "For a paused bot, the pause details and any attempts refused during the pause are visible."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ReviewBotJourneyType = typeof reviewBotJourney;

export default reviewBotJourney;
