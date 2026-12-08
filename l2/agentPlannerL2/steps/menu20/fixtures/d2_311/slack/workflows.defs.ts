/// <mls fileReference="_102047_/l4/slack/workflows.defs.ts" enhancement="_blank"/>

import type { Ns5WorkflowsArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const slackWorkflows = {
  "schemaVersion": "2026-09-17-ns5-workflows-v3",
  "moduleName": "slack",
  "processes": [
    {
      "processId": "receiveSlackMessage",
      "title": "Receive a Slack Direct Message",
      "description": "Handle a Slack direct-message arrival, relay eligible text to collab-messages, and record the outcome once per Slack message.",
      "trigger": {
        "kind": "event",
        "event": "slack.messageArrived"
      },
      "tasks": [
        {
          "taskId": "relayIncomingMessage",
          "kind": "mechanical",
          "entityRef": "SlackConversation",
          "effect": "create",
          "entityEffects": [
            {
              "entityId": "SlackConversation",
              "effects": [
                "create",
                "update"
              ]
            }
          ],
          "next": [
            "recordIncomingOutcome"
          ],
          "description": "Resolve the bot and direct conversation, look up the author's Slack display name for a new conversation, and relay eligible text to collab-messages, retaining the conversation dates and any returned room reference when the arrival is recorded."
        },
        {
          "taskId": "recordIncomingOutcome",
          "kind": "mechanical",
          "entityRef": "MessageAuditRecord",
          "effect": "create",
          "next": [],
          "description": "Append one inbound audit record for the delivered, refused, or failed outcome, including any collab-messages message reference or reason, and append nothing if collab-messages was unreachable."
        }
      ],
      "room": "exclusive",
      "functions": [
        {
          "functionId": "acceptSlackMessage",
          "description": "Accept the platform-verified Slack notice and acknowledge bot messages, edits, removals, thread replies, and channel messages without writing or forwarding anything. For a new direct message from a person, recognize repeats by the Slack message identifier within its conversation, even across distinct deliveries. Record a refusal for an inactive bot, blocked conversation, or non-text message; otherwise pass the conversation reference, employee audience, selected agent, one-to-one context, Slack author account and display name, Slack timestamp, and text to collab-messages. Retain its room and message reference on success or audit its refusal as failed with the supplied reason, then acknowledge Slack. If collab-messages is unreachable, commit no conversation or audit changes and return a retryable failure to Slack; repeated completed arrivals neither forward nor append again. No human notification is sent.",
          "receives": "slack.messageArrived"
        }
      ]
    },
    {
      "processId": "sendSlackMessage",
      "title": "Send a Slack Direct Message",
      "description": "Send collab-messages text to an existing Slack conversation and return the outcome without repeating a completed send.",
      "trigger": {
        "kind": "event",
        "event": "cm.sendChannelMessage"
      },
      "tasks": [
        {
          "taskId": "sendAndRecordOutcome",
          "kind": "mechanical",
          "entityRef": "MessageAuditRecord",
          "effect": "create",
          "next": [],
          "description": "Send eligible text through the conversation's own bot, splitting it into ordered Slack messages as needed, and append the audit outcome for the send or refusal unless Slack is unreachable."
        }
      ],
      "room": "exclusive",
      "functions": [
        {
          "functionId": "acceptChannelSend",
          "description": "Accept a send request from collab-messages at any time, whether or not it is a reply, and recognize repeats by its request reference. Resolve the destination only from the stored conversation and refuse with a reason if the conversation is missing or blocked or its bot is inactive. For eligible text, send the parts in order, audit the delivered outcome or Slack's failure reason, and return the corresponding result to collab-messages. If Slack is unreachable, append no audit record and return a retryable failure; on retry do not resend any part already confirmed by Slack. A completed duplicate returns the same result without sending or auditing again. No human notification is sent.",
          "receives": "cm.sendChannelMessage"
        }
      ]
    },
    {
      "processId": "syncConversationIdentity",
      "title": "Apply Conversation Identification",
      "description": "Apply or clear the identification supplied by collab-messages without using it to decide who may send or receive messages.",
      "trigger": {
        "kind": "event",
        "event": "cm.setChannelConversationIdentity"
      },
      "tasks": [
        {
          "taskId": "applyConversationIdentity",
          "kind": "mechanical",
          "entityRef": "SlackConversation",
          "effect": "update",
          "next": [],
          "description": "Update the referenced conversation with the identification supplied by collab-messages, or clear it, for display and audit only."
        }
      ],
      "room": "exclusive",
      "functions": [
        {
          "functionId": "acceptConversationIdentity",
          "description": "Accept the request from collab-messages, validate the conversation reference and the supplied identification or explicit clear, and return confirmation or a reason for rejection. Store only the supplied employee email or external person reference and display name, or clear the identification; repeating an already applied value leaves the conversation unchanged. No human notification is sent.",
          "receives": "cm.setChannelConversationIdentity"
        }
      ]
    },
    {
      "processId": "disableSlackDelivery",
      "title": "Stop Slack Delivery on Request",
      "description": "Act on an emergency request from collab-messages to block a conversation or pause the bot, preserving who requested it, when, and why.",
      "trigger": {
        "kind": "event",
        "event": "cm.disableChannel"
      },
      "tasks": [
        {
          "taskId": "blockConversationFromCm",
          "kind": "mechanical",
          "entityRef": "SlackConversation",
          "effect": "transition",
          "transitionRef": "blockByCm",
          "next": [],
          "description": "For a conversation-targeted request, block that conversation and record collab-messages as the source, the time, and the supplied reason."
        },
        {
          "taskId": "pauseBotFromCm",
          "kind": "mechanical",
          "entityRef": "SlackBot",
          "effect": "transition",
          "transitionRef": "pauseByCm",
          "next": [],
          "description": "For a bot-targeted request, pause that bot and record collab-messages as the source, the time, and the supplied reason."
        }
      ],
      "room": "exclusive",
      "functions": [
        {
          "functionId": "acceptChannelDisable",
          "description": "Accept the emergency request from collab-messages, require a reason and a single valid target, and run only the stage for that target. Return confirmation or a reason the request could not be applied; repeating an applied request does not repeat the transition or overwrite its recorded details. Only the company admin can reverse the change, and no human notification is sent.",
          "receives": "cm.disableChannel"
        }
      ]
    }
  ],
  "journeyDecisions": [
    {
      "journeyId": "registerBot",
      "inProcess": false
    },
    {
      "journeyId": "activateBot",
      "inProcess": false
    },
    {
      "journeyId": "reviewBot",
      "inProcess": false
    },
    {
      "journeyId": "pauseBot",
      "inProcess": false
    },
    {
      "journeyId": "resumeBot",
      "inProcess": false
    },
    {
      "journeyId": "changeAgent",
      "inProcess": false
    },
    {
      "journeyId": "changeAccessKey",
      "inProcess": false
    },
    {
      "journeyId": "deactivateBot",
      "inProcess": false
    },
    {
      "journeyId": "reviewConversation",
      "inProcess": false
    },
    {
      "journeyId": "blockConversation",
      "inProcess": false
    },
    {
      "journeyId": "unblockConversation",
      "inProcess": false
    },
    {
      "journeyId": "reviewAudit",
      "inProcess": false
    }
  ]
} as const satisfies Ns5Readonly<Ns5WorkflowsArtifact>;

export type SlackWorkflowsType = typeof slackWorkflows;

export default slackWorkflows;
