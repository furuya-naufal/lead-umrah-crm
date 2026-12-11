import { describe, expect, it } from "vitest"

import { planStatusUpdate, type MessageStatus, type WebhookStatus } from "./planStatusUpdate"

describe("planStatusUpdate — status hanya naik", () => {
  it.each<[MessageStatus, WebhookStatus]>([
    ["sent", "delivered"],
    ["sent", "read"], // Meta boleh melompati delivered
    ["delivered", "read"],
  ])("%s → %s = update", (current, next) => {
    expect(planStatusUpdate(current, next)).toEqual({ action: "update", to: next })
  })

  it.each<[MessageStatus, WebhookStatus]>([
    ["delivered", "sent"],
    ["read", "sent"],
    ["read", "delivered"],
  ])("%s → %s = skip downgrade (urutan webhook terbalik)", (current, next) => {
    expect(planStatusUpdate(current, next)).toEqual({ action: "skip", reason: "downgrade" })
  })

  it.each<WebhookStatus>(["sent", "delivered", "read", "failed"])("status sama (%s) = skip same", (s) => {
    expect(planStatusUpdate(s, s)).toEqual({ action: "skip", reason: "same" })
  })
})

describe("planStatusUpdate — failed", () => {
  it("sent → failed = update", () => {
    expect(planStatusUpdate("sent", "failed")).toEqual({ action: "update", to: "failed" })
  })

  it.each<MessageStatus>(["delivered", "read"])("%s → failed = skip (sudah sampai)", (current) => {
    expect(planStatusUpdate(current, "failed")).toEqual({ action: "skip", reason: "failed_too_late" })
  })

  it.each<WebhookStatus>(["sent", "delivered", "read"])("failed → %s = skip (status akhir)", (next) => {
    expect(planStatusUpdate("failed", next)).toEqual({ action: "skip", reason: "final" })
  })
})

describe("planStatusUpdate — pesan masuk", () => {
  it.each<WebhookStatus>(["sent", "delivered", "read", "failed"])("received → %s = skip inbound", (next) => {
    expect(planStatusUpdate("received", next)).toEqual({ action: "skip", reason: "inbound" })
  })
})
