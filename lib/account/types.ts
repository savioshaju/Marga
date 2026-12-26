export interface Account {
  isGuest: boolean;
  uid: string | null;
  name: string | null;
  email: string | null;
  agreedOn: string | null;
}
