/// <mls fileReference="_102047_/l4/ordenServicio/access.defs.ts" enhancement="_blank"/>

import type { Ns5AccessArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const ordenServicioAccess = {
  "schemaVersion": "2026-09-12-ns5-access-v3",
  "moduleName": "ordenServicio",
  "actors": [
    {
      "actorId": "recepcionista",
      "kind": "internal",
      "origin": "named",
      "title": "Recepcionista",
      "description": "Persona de la organización que recibe el aparato del cliente, abre la orden de servicio con los datos del cliente, el aparato, el defecto informado y las fotos, y entrega el aparato finalizando la orden.",
      "personEntity": ""
    },
    {
      "actorId": "tecnico",
      "kind": "internal",
      "origin": "named",
      "title": "Técnico",
      "description": "Persona de la organización que analiza el aparato, registra el diagnóstico, las piezas necesarias con costo interno y el valor del presupuesto; realiza la reparación, registra lo que hizo y marca la orden como lista.",
      "personEntity": ""
    },
    {
      "actorId": "cliente",
      "kind": "external",
      "origin": "named",
      "title": "Cliente",
      "description": "Persona que trae el aparato al servicio técnico, recibe el presupuesto y lo aprueba o lo rechaza desde el portal, y accede al portal para ver solamente sus propias órdenes con estado, diagnóstico y valor del presupuesto.",
      "personEntity": "Cliente"
    }
  ],
  "grants": [
    {
      "grantId": "gestionOrdenesRecepcion",
      "actorRef": "recepcionista",
      "title": "Gestión de clientes y órdenes de servicio",
      "description": "El recepcionista localiza clientes por documento o contacto y gestiona las órdenes de servicio: abre la orden, entrega el aparato y finaliza.",
      "entityRefs": [
        "Cliente",
        "OrdenServicio"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos los clientes y todas las órdenes de servicio de la organización."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "El recepcionista lee y actualiza el registro completo del cliente y de la orden de servicio."
      }
    },
    {
      "grantId": "diagnosticoReparacionTecnico",
      "actorRef": "tecnico",
      "title": "Diagnóstico, presupuesto y reparación de órdenes",
      "description": "El técnico localiza las órdenes pendientes, registra el diagnóstico, las piezas con costo interno y el presupuesto, y registra la reparación hasta marcar la orden como lista.",
      "entityRefs": [
        "OrdenServicio"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todas las órdenes de servicio de la organización."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "El técnico lee y actualiza el registro completo de la orden de servicio."
      }
    },
    {
      "grantId": "consultaDecisionCliente",
      "actorRef": "cliente",
      "title": "Mis órdenes y decisión del presupuesto",
      "description": "El cliente ve solamente sus propias órdenes y aprueba o rechaza el presupuesto desde el portal.",
      "entityRefs": [
        "OrdenServicio"
      ],
      "dataScope": {
        "mode": "own",
        "description": "Órdenes de servicio vinculadas al cliente autenticado mediante la relación con Cliente.",
        "anchorEntity": "Cliente"
      },
      "disclosure": {
        "mode": "fieldsOnly",
        "description": "El cliente lee el número, el estado, el diagnóstico y el valor del presupuesto de sus propias órdenes; no ve el costo interno de las piezas ni las anotaciones del técnico.",
        "allowedFields": [
          "OrdenServicio.numero",
          "OrdenServicio.status",
          "OrdenServicio.details.diagnostico",
          "OrdenServicio.details.valorPresupuesto"
        ]
      }
    }
  ]
} as const satisfies Ns5Readonly<Ns5AccessArtifact>;

export type OrdenServicioAccessType = typeof ordenServicioAccess;

export default ordenServicioAccess;
