export type PrivateKind = "otp" | "aadhaar" | "password";

export interface MaskedText {
  text: string;
  hidden: PrivateKind[];
}
