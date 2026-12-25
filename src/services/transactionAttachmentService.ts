import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { DocumentPickerAsset } from "expo-document-picker";

export interface TransactionAttachmentMeta {
  receipt?: Pick<DocumentPickerAsset, "name" | "mimeType" | "size"> & { uri: string };
  coords?: {
    latitude: number;
    longitude: number;
    accuracy: number | null;
  };
}

function storageKey(userId: string, transactionId: string): string {
  return `budgetin.attachments.${userId}.${transactionId}`;
}

async function readValue(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function writeValue(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function saveTransactionAttachment(
  userId: string,
  transactionId: string,
  attachment: TransactionAttachmentMeta,
): Promise<TransactionAttachmentMeta> {
  const saved: TransactionAttachmentMeta = { coords: attachment.coords };

  if (attachment.receipt) {
    const safeName = attachment.receipt.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const receiptDirectory = new Directory(
      Paths.document,
      "budgetin",
      "receipts",
      userId,
      transactionId,
    );
    receiptDirectory.create({ intermediates: true, idempotent: true });

    const destination = new File(receiptDirectory, `${Date.now()}-${safeName}`);
    await new File(attachment.receipt.uri).copy(destination);
    saved.receipt = {
      name: attachment.receipt.name,
      mimeType: attachment.receipt.mimeType,
      size: attachment.receipt.size,
      uri: destination.uri,
    };
  }

  await writeValue(storageKey(userId, transactionId), JSON.stringify(saved));
  return saved;
}

export async function loadTransactionAttachment(
  userId: string,
  transactionId: string,
): Promise<TransactionAttachmentMeta | null> {
  try {
    const stored = await readValue(storageKey(userId, transactionId));
    if (!stored) return null;
    const attachment = JSON.parse(stored) as TransactionAttachmentMeta;

    if (attachment.receipt?.uri && Platform.OS !== "web") {
      if (!new File(attachment.receipt.uri).exists) {
        attachment.receipt = undefined;
      }
    }

    return attachment.receipt || attachment.coords ? attachment : null;
  } catch (error) {
    console.warn("Lampiran transaksi tidak dapat dipulihkan:", error);
    return null;
  }
}
