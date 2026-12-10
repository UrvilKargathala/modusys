export type QuoteTemplateNote = { id: string; text: string };

export type QuoteTemplateTerm = { id: string; text: string };

export type QuoteTemplatePaymentTerm = { id: string; text: string };

export type QuoteTemplateSettings = {
  layout: {
    referencePdfName: string | null;
    referencePdfUploadedAt: string | null;
    showUnitLevelPricing: boolean;
    installationFreightText: string;
    quoteValidityText: string;
    chequePayableTo: string;
    ownFactory?: boolean;
    poStatusLabels?: Record<string, string>;
    poHiddenStatuses?: string[];
  };
  branding: {
    logoDataUrl: string | null;
    companyName: string;
    tagline: string;
    address: string;
    addressLine2: string;
    email: string;
    phone: string;
    defaultMarkupMultiplier: number;
  };
  banking: {
    bankName: string;
    branch: string;
    accountName: string;
    accountNumber: string;
    ifscCode: string;
  };
  signature: {
    companyName: string;
    signatureTitle: string;
    additionalFooterText: string;
  };
  notes: QuoteTemplateNote[];
  terms: QuoteTemplateTerm[];
  paymentTerms: QuoteTemplatePaymentTerm[];
};
