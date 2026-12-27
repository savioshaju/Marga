export type DeliveryResult = { channel: string; status: string; code?: number };

export function describeDelivery(results?: DeliveryResult[]) {
  return results?.map(({channel, status, code}) => {
    const name = channel === "whatsapp" ? "WhatsApp" : channel === "sms" ? "SMS" : "Email";
    if (status === "delivered") return name + " delivered.";
    if (status === "accepted") return name + " accepted by provider. Delivery unconfirmed.";
    if (code === 63015) return "WhatsApp failed (63015). Join the sandbox first.";
    if (code === 63016) return "WhatsApp failed (63016). Message the sender to reopen the 24-hour window or use an approved template.";
    return name + " failed" + (code ? " (" + code + ")" : "") + ". Check the provider settings.";
  }).join(" ") || "No delivery information returned.";
}
