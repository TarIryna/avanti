import type { FiscalOperationSnapshot } from "./types";

// Proposed wire format. Routes, transport and authentication are subject to agreement.
type OperationRequest = {
  version: "1";
  operationId: string;
};

export type PrepareDocumentRequest = OperationRequest & {
  idempotencyKey: string;
  snapshot: Readonly<FiscalOperationSnapshot>;
};

export type PrepareDocumentResponse = OperationRequest & {
  status: "prepared";
  documentId: string;
};

export type GetSigningXmlRequest = OperationRequest & { documentId: string };
export type GetSigningXmlResponse = GetSigningXmlRequest & {
  encoding: "base64";
  xml: string;
};

export type SubmitSignedDocumentRequest = GetSigningXmlRequest & {
  idempotencyKey: string;
  encoding: "base64";
  signedDocument: string;
};

export type SubmitSignedDocumentResponse = OperationRequest & {
  status: "processing" | "submission_unknown";
};

export type GetOperationStatusRequest = OperationRequest;
export type GetOperationStatusResponse = OperationRequest & {
  status: "prepared" | "processing" | "issued" | "failed" | "submission_unknown" | "reconcile_required";
};

export type GetRegistrationResultRequest = OperationRequest;
export type GetRegistrationResultResponse = OperationRequest & (
  | { status: "pending" | "submission_unknown" | "reconcile_required" }
  | { status: "issued"; fiscalNumber: string; registerId: string; registeredAt: string; receiptUrl?: string }
  | { status: "failed"; code: string; message: string }
);

export type PrroContractError = {
  code: "invalid_request" | "unauthorized" | "not_found" | "idempotency_conflict" | "reconciliation_required";
  message: string;
};
