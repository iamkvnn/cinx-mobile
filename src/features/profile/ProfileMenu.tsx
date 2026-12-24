import { Award, Bell, BookOpen, CalendarDays, CreditCard, Compass, ExternalLink, FileText, LogOut, MonitorCog, Receipt, ShieldCheck, UserRound, Users, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { colors, ListGroup, ListItem } from "@/shared/ui";

export type ProfileTab = "profile" | "friends" | "security" | "display" | "learning";

type Item = { key: string; icon: LucideIcon; label: string; badge?: number; tab?: ProfileTab; to?: string; external?: boolean };
type Group = { label: string; items: Item[] };

/** The grouped menu (Tài khoản · Học tập) as the phone's inset grouped settings list, sign-out last on its own. */
export function ProfileMenu({ unread, onTab, onGo, onPolicies, onSignOut }: { unread: number; onTab: (tab: ProfileTab) => void; onGo: (path: string) => void; onPolicies: () => void; onSignOut: () => void }) {
  const { t } = useTranslation(["profile", "mEngage"]);
  const groups: Group[] = [
    {
      label: t("profile:menu.account"),
      items: [
        { key: "profile", icon: UserRound, label: t("profile:menu.profile"), tab: "profile" },
        { key: "friends", icon: Users, label: t("profile:menu.friends"), tab: "friends" },
        { key: "security", icon: ShieldCheck, label: t("profile:menu.security"), tab: "security" },
        { key: "notifications", icon: Bell, label: t("profile:menu.notifications"), badge: unread, to: "/notifications" },
        { key: "display", icon: MonitorCog, label: t("profile:menu.display"), tab: "display" },
      ],
    },
    {
      label: t("profile:menu.learning"),
      items: [
        { key: "learning", icon: Compass, label: t("profile:menu.learningProfile"), tab: "learning" },
        { key: "courses", icon: BookOpen, label: t("profile:menu.courses"), to: "/learning" },
        { key: "certificates", icon: Award, label: t("profile:menu.certificates"), to: "/certificates" },
        { key: "week", icon: CalendarDays, label: t("mEngage:profile.week"), to: "/week" },
        { key: "orders", icon: Receipt, label: t("profile:orders.title"), to: "/orders" },
        { key: "plan", icon: CreditCard, label: t("mEngage:profile.plan"), to: "/my-plan" },
      ],
    },
    {
      label: "",
      items: [{ key: "policies", icon: FileText, label: t("mEngage:profile.policies"), external: true }],
    },
  ];
  return (
    <View accessibilityRole="menu" className="gap-6">
      {groups.map((g) => (
        <ListGroup key={g.label || "more"} title={g.label || undefined}>
          {g.items.map((item) => (
            <ListItem
              key={item.key}
              icon={item.icon}
              label={item.label}
              badge={item.badge}
              chevron={!item.external}
              trailing={item.external ? <ExternalLink size={16} color={colors.fgSubtle} /> : undefined}
              onPress={() => (item.tab ? onTab(item.tab) : item.to ? onGo(item.to) : onPolicies())}
            />
          ))}
        </ListGroup>
      ))}
      <ListGroup>
        <ListItem icon={LogOut} label={t("profile:security.logout")} danger chevron={false} onPress={onSignOut} />
      </ListGroup>
    </View>
  );
}
