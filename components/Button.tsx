import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { hasPage } from "./hasPage";
import { Icon, type IconName } from "./Icon";

type Look = {
  /** One primary button per task. Everything else is secondary, outline or quiet. */
  kind?: "primary" | "secondary" | "outline" | "quiet" | "plain";
  icon?: IconName;
  children: ReactNode;
};
type AsLink = Look & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className">;
type AsButton = Look & { href?: undefined } & Omit<ComponentProps<"button">, "className">;

/** Give it an href and it is a link. Otherwise it is a button. Both are at least 56 px high. */
export function Button({ kind = "plain", icon, children, ...rest }: AsLink | AsButton) {
  const inside = (
    <>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
    </>
  );
  if (rest.href !== undefined) {
    // A page that is not built yet cannot be loaded ahead.
    const isMissing = rest.href.startsWith("/") && !hasPage(rest.href);
    return (
      <Link className={`btn ${kind}`} {...rest} prefetch={isMissing ? false : rest.prefetch}>
        {inside}
      </Link>
    );
  }
  return (
    <button type="button" className={`btn ${kind}`} {...rest}>
      {inside}
    </button>
  );
}
