import type { TransactionType } from '../../domain/entities';

export type SupportedModelTransactionType = Extract<
  TransactionType,
  'EXPENSE' | 'INCOME'
>;

export type OnDeviceCategoryAbstentionReason =
  | 'LOW_CONFIDENCE'
  | 'LOW_MARGIN'
  | 'OOV'
  | 'TYPE_UNSUPPORTED'
  | 'MODEL_UNAVAILABLE'
  | 'INVALID_RESULT'
  | 'TIMEOUT';

export type OnDeviceCategoryPrediction = {
  modelId: string;
  modelVersion: string;
  taxonomyVersion: number;
  parentCategoryKey?: string;
  subcategoryKey?: string;
  top1Probability: number;
  top2Probability: number;
  calibratedConfidence: number;
  abstained: boolean;
  reason?: OnDeviceCategoryAbstentionReason;
  latencyMs: number;
};

export type OnDeviceBillClassifierStatus = {
  available: boolean;
  loaded: boolean;
  modelId?: string;
  modelVersion?: string;
  taxonomyVersion?: number;
  reason?: string;
};

export type OnDeviceBillClassifierPort = {
  status(): Promise<OnDeviceBillClassifierStatus>;
  /**
   * Legacy category-only contract. It depends on a transaction type supplied
   * by the rule parser and must not be used for the end-to-end classifier.
   */
  classify(
    text: string,
    type: SupportedModelTransactionType,
  ): Promise<OnDeviceCategoryPrediction>;
  close(): Promise<void>;
};

export type EndToEndBillAbstentionReason =
  | OnDeviceCategoryAbstentionReason
  | 'OUT_OF_DISTRIBUTION'
  | 'MULTI_EVENT'
  | 'NEGATED_EVENT'
  | 'AMBIGUOUS_TRANSACTION_TYPE';

/**
 * Prediction produced directly from normalized user text. Rules do not supply
 * transaction type or category features to this contract.
 */
export type EndToEndBillPrediction = {
  modelId: string;
  modelVersion: string;
  taxonomyVersion: number;
  transactionType?: TransactionType;
  parentCategoryKey?: string;
  subcategoryKey?: string;
  typeTop1Probability: number;
  typeTop2Probability: number;
  categoryTop1Probability?: number;
  categoryTop2Probability?: number;
  calibratedConfidence: number;
  abstained: boolean;
  reason?: EndToEndBillAbstentionReason;
  latencyMs: number;
};

/** Target contract for raw text -> final semantic classification. */
export type EndToEndBillClassifierPort = {
  status(): Promise<OnDeviceBillClassifierStatus>;
  classify(text: string): Promise<EndToEndBillPrediction>;
  close(): Promise<void>;
};
