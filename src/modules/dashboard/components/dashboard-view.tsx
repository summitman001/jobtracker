import { Briefcase, Building2, CalendarClock, Hourglass, MailCheck, MessageSquareReply } from "lucide-react";
import { Panel } from "@/components/shared/panel";
import { StatCard } from "@/components/shared/stat-card";
import { APPLICATION_STATUS_LABEL } from "@/modules/applications";
import type { DashboardData } from "../queries";
import { AwaitingList, ReminderList } from "./follow-up-list";
import { RecentApplications } from "./recent-applications";
import { StatusChart } from "./status-chart";

export function DashboardView({ data }: { data: DashboardData }) {
  const { totals, statusCounts, recent, reminders } = data;
  const chartData = statusCounts.map((s) => ({ label: APPLICATION_STATUS_LABEL[s.status], count: s.count }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Şirketler" value={totals.companies} icon={Building2} />
        <StatCard title="Başvurular" value={totals.applications} icon={Briefcase} />
        <StatCard title="Gönderilen e-postalar" value={totals.emailsSent} icon={MailCheck} hint="Gmail ile gönderilip kaydedilenler" />
        <StatCard title="Yanıt alınanlar" value={totals.responded} icon={MessageSquareReply} />
        <StatCard title="Görüşmeye çağrılanlar" value={totals.interviewInvited} icon={CalendarClock} />
        <StatCard title="Yanıt bekleyenler" value={totals.awaitingReply} icon={Hourglass} hint="Gönderildi ve Yanıt Bekleniyor" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Başvuru durumları" description="Tüm başvuruların duruma göre dağılımı">
          {totals.applications === 0 ? (
            <p className="text-sm text-muted-foreground">Grafik, ilk başvuru eklendiğinde görünecek.</p>
          ) : (
            <StatusChart data={chartData} />
          )}
        </Panel>
        <Panel title="Son başvurular" description="En son eklenen 5 kayıt">
          <RecentApplications items={recent} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`Bugün takip edilecekler (${reminders.todayCount})`} description="Vadesi bugün olan açık hatırlatmalar">
          <ReminderList items={reminders.today} total={reminders.todayCount} emptyText="Bugün için hatırlatma yok." />
        </Panel>
        <Panel title={`Gecikmiş takipler (${reminders.overdueCount})`} description="Vadesi geçmiş, tamamlanmamış hatırlatmalar">
          <ReminderList items={reminders.overdue} total={reminders.overdueCount} emptyText="Gecikmiş hatırlatma yok." />
        </Panel>
        <Panel title={`Yaklaşan görüşmeler (${reminders.interviewCount})`} description="Bugün ve sonrası için görüşme hatırlatmaları">
          <ReminderList items={reminders.interviews} total={reminders.interviewCount} emptyText="Yaklaşan görüşme yok." />
        </Panel>
        <Panel title={`Yanıt bekleyen başvurular (${reminders.awaitingCount})`} description="Gönderildi ve Yanıt Bekleniyor durumundakiler">
          <AwaitingList items={reminders.awaiting} total={reminders.awaitingCount} />
        </Panel>
      </div>
    </div>
  );
}
