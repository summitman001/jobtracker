import { Bell, Briefcase, Building2, FileText, LayoutDashboard, Mail, Settings, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  /** Modülün PLAN.md'deki geliştirme aşaması; yer tutucu sayfada dürüstçe gösterilir. */
  stage: string;
};

export const navItems: NavItem[] = [
  { href: "/", title: "Dashboard", description: "Başvuru ve takip özeti", icon: LayoutDashboard, stage: "Aşama 3" },
  { href: "/companies", title: "Şirketler", description: "Şirketler ve iletişim kişileri", icon: Building2, stage: "Aşama 4" },
  { href: "/applications", title: "Başvurular", description: "Başvuru listesi ve durumları", icon: Briefcase, stage: "Aşama 5" },
  { href: "/cv", title: "CV'ler", description: "PDF CV dosyaları", icon: FileText, stage: "Aşama 6" },
  { href: "/email", title: "E-posta", description: "Şablonlar, gönderim ve geçmiş", icon: Mail, stage: "Aşama 7 ve 8" },
  { href: "/reminders", title: "Hatırlatmalar", description: "Takip tarihleri ve görüşmeler", icon: Bell, stage: "Aşama 9" },
  { href: "/settings", title: "Ayarlar", description: "Hesap ve Gmail bağlantısı", icon: Settings, stage: "Aşama 8" },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
