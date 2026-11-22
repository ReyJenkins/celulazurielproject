import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Calendar,
  CheckCircle2,
  UserCheck,
  UserX,
  UserPlus,
  Trash2,
  Plus,
  Users,
  FileSpreadsheet,
  Printer,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  listMeetings,
  createMeeting,
  getMeetingAttendance,
  toggleAttendance,
  addVisitorAttendance,
  deleteAttendanceRecord,
  deleteMeeting,
  getPeriodReport,
} from "@/lib/attendance.functions";
import { listAreaMembers } from "@/lib/members.functions";
import type { CellMeeting, CellAttendance, MeetingType } from "@/lib/attendance.types";
import type { AdminMember } from "@/lib/cell-data";
import { ConfirmAction } from "@/components/ConfirmAction";

interface AttendanceTabProps {
  isMaster: boolean;
  members: AdminMember[];
}

type PeriodFilter = "week" | "month" | "current";

export function AttendanceTab({ isMaster: _isMaster, members }: AttendanceTabProps) {
  const qc = useQueryClient();
  const getMeetingsFn = useServerFn(listMeetings);
  const createMeetingFn = useServerFn(createMeeting);
  const getAttendanceFn = useServerFn(getMeetingAttendance);
  const toggleAttendanceFn = useServerFn(toggleAttendance);
  const addVisitorFn = useServerFn(addVisitorAttendance);
  const deleteRecordFn = useServerFn(deleteAttendanceRecord);
  const deleteMeetingFn = useServerFn(deleteMeeting);
  const getPeriodReportFn = useServerFn(getPeriodReport);
  const listMembersFn = useServerFn(listAreaMembers);

  const { data: areaMembersData = [] } = useQuery({
    queryKey: ["members-area"],
    queryFn: () => listMembersFn(),
    enabled: !members || members.length === 0,
  });

  const allRegisteredMembers = useMemo(() => {
    if (members && members.length > 0) return members;
    return areaMembersData;
  }, [members, areaMembersData]);

  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [showNewMeeting, setShowNewMeeting] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [meetingToDelete, setMeetingToDelete] = useState<string | null>(null);

  // Formulário de Nova Reunião
  const [meetingType, setMeetingType] = useState<MeetingType>("Célula de Sábado");
  const [meetingDate, setMeetingDate] = useState<string>(() => {
    return new Date().toISOString().slice(0, 10);
  });

  // Filtro de relatório (Semana atual / Mês inteiro / Reunião ativa)
  const [reportPeriod, setReportPeriod] = useState<PeriodFilter>("week");
  const [exporting, setExporting] = useState(false);

  // Queries
  const { data: meetings = [], isLoading: loadingMeetings } = useQuery({
    queryKey: ["cell-meetings"],
    queryFn: () => getMeetingsFn(),
  });

  // Default to first meeting if not selected
  const activeMeetingId = selectedMeetingId ?? (meetings[0]?.id ?? null);
  const currentMeeting = meetings.find((m) => m.id === activeMeetingId);

  const { data: attendanceRecords = [], isLoading: loadingAttendance } = useQuery({
    queryKey: ["cell-attendance", activeMeetingId],
    enabled: !!activeMeetingId,
    queryFn: () => getAttendanceFn({ data: { meetingId: activeMeetingId! } }),
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: createMeetingFn,
    onSuccess: (newMeeting) => {
      toast.success("Encontro registrado com sucesso!");
      void qc.invalidateQueries({ queryKey: ["cell-meetings"] });
      setSelectedMeetingId(newMeeting.id);
      setShowNewMeeting(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: toggleAttendanceFn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["cell-attendance", activeMeetingId] });
    },
    onError: (e) => toast.error(e.message),
  });

  const addVisitorMutation = useMutation({
    mutationFn: addVisitorFn,
    onSuccess: () => {
      toast.success("Visitante adicionado!");
      setVisitorName("");
      void qc.invalidateQueries({ queryKey: ["cell-attendance", activeMeetingId] });
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteRecordMutation = useMutation({
    mutationFn: deleteRecordFn,
    onSuccess: () => {
      toast.success("Registro removido");
      void qc.invalidateQueries({ queryKey: ["cell-attendance", activeMeetingId] });
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMeetingMutation = useMutation({
    mutationFn: deleteMeetingFn,
    onSuccess: () => {
      toast.success("Reunião excluída");
      setSelectedMeetingId(null);
      void qc.invalidateQueries({ queryKey: ["cell-meetings"] });
    },
    onError: (e) => toast.error(e.message),
  });

  // Map member names to attendance
  const memberMap = useMemo(() => {
    return new Map(allRegisteredMembers.map((m) => [m.id, m]));
  }, [allRegisteredMembers]);

  // Lista com TODOS os membros cadastrados para que o líder possa marcar presença
  const memberAttendance = useMemo(() => {
    const recordsMap = new Map(
      attendanceRecords
        .filter((a) => !a.is_visitor && a.member_id)
        .map((a) => [a.member_id!, a])
    );

    const list: Array<CellAttendance & { member_id: string }> = [];

    // Primeiro, inclui todos os membros cadastrados na célula
    for (const m of allRegisteredMembers) {
      const existing = recordsMap.get(m.id);
      if (existing) {
        list.push(existing as CellAttendance & { member_id: string });
        recordsMap.delete(m.id);
      } else {
        list.push({
          id: `virtual-${m.id}`,
          meeting_id: activeMeetingId ?? "",
          member_id: m.id,
          present: false,
          is_visitor: false,
          visitor_name: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    // Inclui eventuais registros de presença de membros não listados atualmente
    for (const remaining of recordsMap.values()) {
      if (remaining.member_id) {
        list.push(remaining as CellAttendance & { member_id: string });
      }
    }

    return list;
  }, [attendanceRecords, allRegisteredMembers, activeMeetingId]);

  const visitorsAttendance = useMemo(() => {
    return attendanceRecords.filter((a) => a.is_visitor);
  }, [attendanceRecords]);

  // Metrics
  const totalPresent = useMemo(() => {
    return attendanceRecords.filter((a) => a.present).length;
  }, [attendanceRecords]);

  const totalAbsent = useMemo(() => {
    return memberAttendance.filter((a) => !a.present).length;
  }, [memberAttendance]);

  const totalVisitors = useMemo(() => {
    return visitorsAttendance.length;
  }, [visitorsAttendance]);

  // Tratamento de troca de Tipo de Encontro
  const handleMeetingTypeSelect = (type: MeetingType) => {
    setMeetingType(type);
    const now = new Date();
    const currentDay = now.getDay(); // 0 Dom, 6 Sab

    if (type === "Culto de Domingo") {
      // Sugere próximo domingo
      const diff = (7 - currentDay) % 7;
      const target = new Date(now);
      target.setDate(now.getDate() + diff);
      setMeetingDate(target.toISOString().slice(0, 10));
    } else if (type === "Célula de Sábado") {
      // Sugere próximo sábado
      const diff = (6 - currentDay + 7) % 7;
      const target = new Date(now);
      target.setDate(now.getDate() + diff);
      setMeetingDate(target.toISOString().slice(0, 10));
    }
  };

  const handleCreateMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const date = String(fd.get("date") ?? "").trim() || meetingDate;
    if (!date) {
      toast.error("Informe a data do encontro");
      return;
    }
    createMutation.mutate({
      data: {
        date,
        meeting_type: meetingType,
        topic: String(fd.get("topic") ?? "").trim() || null,
        location: String(fd.get("location") ?? "").trim() || null,
        notes: String(fd.get("notes") ?? "").trim() || null,
      },
    });
  };

  const handleToggle = (record: CellAttendance & { member_id?: string }) => {
    if (record.id && !record.id.startsWith("virtual-")) {
      toggleMutation.mutate({
        data: {
          attendanceId: record.id,
          present: !record.present,
        },
      });
    } else if (activeMeetingId && record.member_id) {
      toggleMutation.mutate({
        data: {
          meetingId: activeMeetingId,
          memberId: record.member_id,
          present: !record.present,
        },
      });
    }
  };

  const handleAddVisitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMeetingId) return;
    if (!visitorName.trim()) {
      toast.error("Digite o nome do visitante");
      return;
    }
    addVisitorMutation.mutate({
      data: {
        meetingId: activeMeetingId,
        visitorName: visitorName.trim(),
      },
    });
  };

  // Obter dados compilados para os relatórios (Excel / PDF)
  const getReportData = async () => {
    const now = new Date();
    let startDate: string | undefined;
    let endDate: string | undefined;
    let periodLabel = "Semana Atual";

    if (reportPeriod === "week") {
      const day = now.getDay();
      const start = new Date(now);
      start.setDate(now.getDate() - day);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      startDate = start.toISOString().slice(0, 10);
      endDate = end.toISOString().slice(0, 10);
      periodLabel = `Semana Atual (${start.toLocaleDateString("pt-BR")} a ${end.toLocaleDateString("pt-BR")})`;
    } else if (reportPeriod === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      startDate = start.toISOString().slice(0, 10);
      endDate = end.toISOString().slice(0, 10);
      periodLabel = `Mês Inteiro (${now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })})`;
    } else if (reportPeriod === "current" && currentMeeting) {
      startDate = currentMeeting.date;
      endDate = currentMeeting.date;
      periodLabel = `Encontro de ${currentMeeting.date.split("-").reverse().join("/")} (${currentMeeting.meeting_type ?? "Célula"})`;
    }

    const fetchedMeetings = await getPeriodReportFn({ data: { startDate, endDate } });

    // Se for o período atual e ainda não tiver vindo pelo getPeriodReport, usa os dados locais
    const dataset =
      reportPeriod === "current" && currentMeeting
        ? [
          {
            ...currentMeeting,
            cell_attendance: attendanceRecords,
          },
        ]
        : fetchedMeetings;

    let totalPresentCount = 0;
    let totalAbsentCount = 0;
    let totalVisitorCount = 0;

    const meetingsList = dataset.map((m) => {
      const attList = m.cell_attendance ?? [];
      const presentCount = attList.filter((a) => a.present).length;
      const absentCount = attList.filter((a) => !a.is_visitor && !a.present).length;
      const visitorCount = attList.filter((a) => a.is_visitor).length;

      totalPresentCount += presentCount;
      totalAbsentCount += absentCount;
      totalVisitorCount += visitorCount;

      return {
        ...m,
        presentCount,
        absentCount,
        visitorCount,
        attendance: attList,
      };
    });

    return {
      periodLabel,
      totalMeetings: meetingsList.length,
      totalPresent: totalPresentCount,
      totalAbsent: totalAbsentCount,
      totalVisitors: totalVisitorCount,
      meetings: meetingsList,
    };
  };

  // Exportar Excel (.csv compatível com Excel UTF-8 com BOM e ponto-e-vírgula)
  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const data = await getReportData();

      if (data.meetings.length === 0) {
        toast.error("Nenhuma reunião encontrada no período selecionado.");
        return;
      }

      const escapeCsv = (val: unknown): string => {
        if (val == null) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      let csv = "";
      csv += `${escapeCsv("RELATÓRIO DE FREQUÊNCIA - CÉLULA ZURIEL (IGREJA VIDEIRA)")}\r\n`;
      csv += `${escapeCsv("Período:")};${escapeCsv(data.periodLabel)}\r\n`;
      csv += `${escapeCsv("Data de Emissão:")};${escapeCsv(new Date().toLocaleString("pt-BR"))}\r\n\r\n`;

      csv += `${escapeCsv("RESUMO GERAL")}\r\n`;
      csv += `${escapeCsv("Total de Encontros Realizados:")};${data.totalMeetings}\r\n`;
      csv += `${escapeCsv("Total de Presenças (Membros + Visitantes):")};${data.totalPresent}\r\n`;
      csv += `${escapeCsv("Total de Faltas (Membros):")};${data.totalAbsent}\r\n`;
      csv += `${escapeCsv("Total de Visitantes:")};${data.totalVisitors}\r\n\r\n`;

      csv += `${escapeCsv("LISTAGEM DOS ENCONTROS")}\r\n`;
      csv += [
        escapeCsv("Data"),
        escapeCsv("Tipo de Encontro"),
        escapeCsv("Tema / Descrição"),
        escapeCsv("Local"),
        escapeCsv("Presentes"),
        escapeCsv("Faltas"),
        escapeCsv("Visitantes"),
        escapeCsv("Observações"),
      ].join(";") + "\r\n";

      for (const m of data.meetings) {
        const datePt = m.date.split("-").reverse().join("/");
        const type = m.meeting_type ?? "Célula de Sábado";
        const topic = m.topic ?? "";
        const loc = m.location ?? "";
        const notes = m.notes ?? "";
        csv += [
          escapeCsv(datePt),
          escapeCsv(type),
          escapeCsv(topic),
          escapeCsv(loc),
          m.presentCount,
          m.absentCount,
          m.visitorCount,
          escapeCsv(notes),
        ].join(";") + "\r\n";
      }
      csv += "\r\n";

      csv += `${escapeCsv("CHAMADA DETALHADA POR MEMBRO")}\r\n`;
      csv += [
        escapeCsv("Data do Encontro"),
        escapeCsv("Tipo de Encontro"),
        escapeCsv("Nome do Membro"),
        escapeCsv("Função"),
        escapeCsv("Presença"),
      ].join(";") + "\r\n";

      for (const m of data.meetings) {
        const datePt = m.date.split("-").reverse().join("/");
        const type = m.meeting_type ?? "Célula de Sábado";
        const attRecords = m.cell_attendance ?? [];
        const attByMemberId = new Map(
          attRecords.filter((a) => !a.is_visitor && a.member_id).map((a) => [a.member_id!, a])
        );

        // Lista todos os membros cadastrados na chamada detalhada do relatório
        for (const mem of allRegisteredMembers) {
          const att = attByMemberId.get(mem.id);
          const name = mem.full_name || "Membro";
          const role = mem.role_title || "Membro";
          const status = att?.present ? "PRESENTE" : "AUSENTE";
          csv += [
            escapeCsv(datePt),
            escapeCsv(type),
            escapeCsv(name),
            escapeCsv(role),
            escapeCsv(status),
          ].join(";") + "\r\n";
          attByMemberId.delete(mem.id);
        }

        // Outros participantes caso existam
        for (const extraAtt of attByMemberId.values()) {
          const mem = extraAtt.member_id ? memberMap.get(extraAtt.member_id) : null;
          const name = mem?.full_name || "Membro";
          const role = mem?.role_title || "Membro";
          const status = extraAtt.present ? "PRESENTE" : "AUSENTE";
          csv += [
            escapeCsv(datePt),
            escapeCsv(type),
            escapeCsv(name),
            escapeCsv(role),
            escapeCsv(status),
          ].join(";") + "\r\n";
        }
      }
      csv += "\r\n";

      csv += `${escapeCsv("VISITANTES REGISTRADOS")}\r\n`;
      csv += [
        escapeCsv("Data do Encontro"),
        escapeCsv("Tipo de Encontro"),
        escapeCsv("Nome do Visitante"),
      ].join(";") + "\r\n";

      for (const m of data.meetings) {
        const datePt = m.date.split("-").reverse().join("/");
        const type = m.meeting_type ?? "Célula de Sábado";
        const visAtt = (m.cell_attendance ?? []).filter((a) => a.is_visitor);

        for (const vis of visAtt) {
          const name = vis.visitor_name ?? "Visitante";
          csv += [
            escapeCsv(datePt),
            escapeCsv(type),
            escapeCsv(name),
          ].join(";") + "\r\n";
        }
      }

      const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `relatorio_frequencia_${reportPeriod}_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Relatório Excel exportado com sucesso!");
    } catch (err) {
      toast.error(`Erro ao gerar Excel: ${(err as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  // Exportar PDF estilizado via janela de impressão profissional
  const handleExportPdf = async () => {
    try {
      setExporting(true);
      const data = await getReportData();

      if (data.meetings.length === 0) {
        toast.error("Nenhuma reunião encontrada no período selecionado.");
        return;
      }

      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast.error("Permita popups no navegador para gerar o relatório em PDF.");
        return;
      }

      const rowsMeetingsHtml = data.meetings
        .map(
          (m) => `
          <tr>
            <td><strong>${m.date.split("-").reverse().join("/")}</strong></td>
            <td><span class="badge">${m.meeting_type ?? "Célula de Sábado"}</span></td>
            <td>${m.topic ?? "—"}</td>
            <td>${m.location ?? "—"}</td>
            <td style="text-align:center; font-weight:bold; color:#059669">${m.presentCount}</td>
            <td style="text-align:center; font-weight:bold; color:#e11d48">${m.absentCount}</td>
            <td style="text-align:center; font-weight:bold; color:#d97706">${m.visitorCount}</td>
          </tr>
        `
        )
        .join("");

      const rowsDetailHtml = data.meetings
        .map((m) => {
          const datePt = m.date.split("-").reverse().join("/");
          const type = m.meeting_type ?? "Célula de Sábado";
          const mems = (m.cell_attendance ?? []).filter((a) => !a.is_visitor);
          const visitors = (m.cell_attendance ?? []).filter((a) => a.is_visitor);

          return `
            <div style="margin-top: 18px; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; page-break-inside: avoid;">
              <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:8px; margin-bottom:10px;">
                <h4 style="margin:0; font-size:14px; color:#0f172a;">${type} — ${datePt} ${m.topic ? `<span style="font-weight:normal; color:#64748b;">(${m.topic})</span>` : ""}</h4>
                <span style="font-size:12px; color:#64748b;">${m.presentCount} presentes · ${m.absentCount} ausentes · ${m.visitorCount} visitantes</span>
              </div>
              
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div>
                  <strong style="font-size:12px; color:#334155;">Membros Chamados:</strong>
                  <ul style="list-style:none; padding:0; margin:6px 0 0; font-size:11px;">
                    ${mems
              .map((att) => {
                const mem = att.member_id ? memberMap.get(att.member_id) : null;
                const name = mem?.full_name ?? "Membro";
                return `<li style="padding: 3px 0; border-bottom: 1px dashed #f1f5f9; display: flex; justify-content: space-between;">
                          <span>${name}</span>
                          <span style="font-weight:bold; color:${att.present ? "#059669" : "#e11d48"}">${att.present ? "Presente" : "Ausente"}</span>
                        </li>`;
              })
              .join("")}
                  </ul>
                </div>
                <div>
                  <strong style="font-size:12px; color:#334155;">Visitantes de Honra:</strong>
                  ${visitors.length === 0
              ? `<p style="font-size:11px; color:#94a3b8; margin-top:6px;">Nenhum visitante registrado.</p>`
              : `<ul style="list-style:none; padding:0; margin:6px 0 0; font-size:11px;">
                          ${visitors
                .map(
                  (vis) =>
                    `<li style="padding: 3px 0; border-bottom: 1px dashed #f1f5f9; color:#d97706; font-weight:500;">
                                  ★ ${vis.visitor_name ?? "Visitante"}
                                </li>`
                )
                .join("")}
                        </ul>`
            }
                </div>
              </div>
            </div>
          `;
        })
        .join("");

      const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Relatório de Frequência — Célula Zuriel</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; margin: 0; padding: 15px; font-size: 12px; line-height: 1.4; }
    .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
    .church { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; font-weight: 700; margin: 0; }
    .title { font-size: 22px; font-weight: 800; color: #0f172a; margin: 4px 0; }
    .badge { display: inline-block; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600; }
    .stats { display: flex; gap: 10px; margin: 16px 0; }
    .stat-card { flex: 1; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; background: #f8fafc; }
    .stat-val { font-size: 22px; font-weight: 800; margin: 4px 0 0; }
    .stat-lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
    th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-weight: 700; color: #334155; }
    td { border: 1px solid #e2e8f0; padding: 6px 8px; }
    tr:nth-child(even) { background: #f8fafc; }
    .signature { margin-top: 40px; display: flex; justify-content: flex-end; page-break-inside: avoid; }
    .signature-line { width: 240px; text-align: center; border-top: 1px solid #475569; padding-top: 5px; font-size: 11px; color: #475569; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <p class="church">Igreja Videira — Portal da Célula</p>
    <h1 class="title">Célula Zuriel — Relatório de Frequência</h1>
    <p style="margin: 4px 0 0; color: #475569;">${data.periodLabel} · Emitido em ${new Date().toLocaleString("pt-BR")}</p>
  </div>

  <div class="stats">
    <div class="stat-card" style="border-left: 4px solid #6366f1;">
      <div class="stat-lbl">Encontros Realizados</div>
      <div class="stat-val" style="color: #4f46e5;">${data.totalMeetings}</div>
    </div>
    <div class="stat-card" style="border-left: 4px solid #10b981;">
      <div class="stat-lbl">Total de Presenças</div>
      <div class="stat-val" style="color: #059669;">${data.totalPresent}</div>
    </div>
    <div class="stat-card" style="border-left: 4px solid #f43f5e;">
      <div class="stat-lbl">Total de Ausências</div>
      <div class="stat-val" style="color: #e11d48;">${data.totalAbsent}</div>
    </div>
    <div class="stat-card" style="border-left: 4px solid #f59e0b;">
      <div class="stat-lbl">Novos Visitantes</div>
      <div class="stat-val" style="color: #d97706;">${data.totalVisitors}</div>
    </div>
  </div>

  <h3 style="margin: 18px 0 6px; font-size: 14px;">Resumo dos Encontros</h3>
  <table>
    <thead>
      <tr>
        <th>Data</th>
        <th>Tipo</th>
        <th>Tema</th>
        <th>Local</th>
        <th style="text-align:center;">Presentes</th>
        <th style="text-align:center;">Ausentes</th>
        <th style="text-align:center;">Visitantes</th>
      </tr>
    </thead>
    <tbody>
      ${rowsMeetingsHtml}
    </tbody>
  </table>

  <h3 style="margin: 22px 0 6px; font-size: 14px;">Detalhamento de Presença por Reunião</h3>
  ${rowsDetailHtml}

  <div class="signature">
    <div class="signature-line">
      Assinatura do Líder Responsável
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      toast.success("Janela de impressão/PDF gerada!");
    } catch (err) {
      toast.error(`Erro ao gerar PDF: ${(err as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid gap-6">
      {/* Header controls: select meeting or new meeting + Export options */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Calendar className="size-5 text-primary" />
          <span className="font-semibold text-sm">Encontro:</span>
          {loadingMeetings ? (
            <span className="text-sm text-muted-foreground">Carregando encontros...</span>
          ) : meetings.length > 0 ? (
            <Select
              value={activeMeetingId ?? ""}
              onValueChange={(val) => {
                setSelectedMeetingId(val);
                setShowNewMeeting(false);
              }}
            >
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Selecione o encontro..." />
              </SelectTrigger>
              <SelectContent>
                {meetings.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.meeting_type ?? "Célula"} · {m.date.split("-").reverse().join("/")} {m.topic ? `— ${m.topic}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-sm text-muted-foreground">Nenhum encontro registrado ainda.</span>
          )}

          {currentMeeting && (
            <Badge variant="outline" className="hidden sm:inline-flex bg-primary/5">
              {currentMeeting.meeting_type ?? "Célula de Sábado"}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentMeeting && (
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => setMeetingToDelete(currentMeeting.id)}
            >
              <Trash2 className="mr-1.5 size-4" />
              Excluir
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setShowNewMeeting((v) => !v)}
            variant={showNewMeeting ? "secondary" : "default"}
          >
            <Plus className="mr-1.5 size-4" />
            {showNewMeeting ? "Fechar Formulário" : "Novo Encontro"}
          </Button>
        </div>
      </div>

      {/* Relatórios e Exportação */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 border border-border/80 p-3 bg-accent/20">
        <div className="flex flex-wrap items-center gap-3">
          <Sparkles className="size-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Exportar Relatório:
          </span>
          <Select
            value={reportPeriod}
            onValueChange={(val: PeriodFilter) => setReportPeriod(val)}
          >
            <SelectTrigger className="h-8 w-44 text-xs bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Semana Atual</SelectItem>
              <SelectItem value="month">Mês Inteiro</SelectItem>
              <SelectItem value="current">Este Encontro</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            disabled={exporting}
            onClick={handleExportExcel}
          >
            <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            Excel (.csv)
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            disabled={exporting}
            onClick={handleExportPdf}
          >
            <Printer className="size-3.5 text-indigo-600 dark:text-indigo-400" />
            PDF / Imprimir
          </Button>
        </div>
      </div>

      {/* New Meeting Form com seletor de tipo de encontro */}
      {showNewMeeting && (
        <form
          onSubmit={handleCreateMeeting}
          className="surface-card grid gap-4 border-2 border-primary/20 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold">Registrar Encontro / Chamada</h3>
            <Badge variant="secondary">{meetingType}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="grid gap-1.5">
              <Label>Tipo de Encontro *</Label>
              <Select
                value={meetingType}
                onValueChange={(val: MeetingType) => handleMeetingTypeSelect(val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Célula de Sábado">Célula de Sábado</SelectItem>
                  <SelectItem value="Culto de Domingo">Culto de Domingo</SelectItem>
                  <SelectItem value="Outro dia">Outro dia</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Data do Encontro *</Label>
              <Input
                name="date"
                type="date"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label>
                {meetingType === "Outro dia" ? "Tema / Descrição *" : "Tema Ministrado"}
              </Label>
              <Input
                name="topic"
                placeholder={
                  meetingType === "Culto de Domingo"
                    ? "Ex: Culto de Celebração"
                    : meetingType === "Outro dia"
                      ? "Ex: Vigília, Reunião de Líderes"
                      : "Ex: O poder da unidade"
                }
                required={meetingType === "Outro dia"}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>Local</Label>
              <Input
                name="location"
                placeholder={
                  meetingType === "Culto de Domingo"
                    ? "Igreja Videira"
                    : "Casa de Paz / Anfitrião"
                }
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Observações / Pedidos de Oração</Label>
            <Textarea
              name="notes"
              rows={2}
              placeholder="Testemunhos, decisões de fé ou avisos importantes..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNewMeeting(false)}
            >
              Cancelar
            </Button>
            <Button disabled={createMutation.isPending}>
              {createMutation.isPending ? "Criando..." : "Salvar Encontro"}
            </Button>
          </div>
        </form>
      )}

      {/* Metrics Summary Cards */}
      {currentMeeting && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="surface-card flex items-center gap-4 p-4 border-l-4 border-l-emerald-500">
            <div className="flex size-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <UserCheck className="size-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Total de Presentes
              </p>
              <p className="font-display text-2xl font-bold">{totalPresent}</p>
            </div>
          </div>

          <div className="surface-card flex items-center gap-4 p-4 border-l-4 border-l-rose-500">
            <div className="flex size-12 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <UserX className="size-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Total de Ausentes
              </p>
              <p className="font-display text-2xl font-bold">{totalAbsent}</p>
            </div>
          </div>

          <div className="surface-card flex items-center gap-4 p-4 border-l-4 border-l-amber-500">
            <div className="flex size-12 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <UserPlus className="size-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Novos Visitantes
              </p>
              <p className="font-display text-2xl font-bold">{totalVisitors}</p>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Checklist */}
      {currentMeeting ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Members Checklist */}
          <div className="surface-card p-5 lg:col-span-2">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Users className="size-5 text-primary" />
                <h3 className="font-display text-lg font-semibold">
                  Lista de Presença dos Membros
                </h3>
              </div>
              <span className="text-xs text-muted-foreground">
                Clique para alternar presença
              </span>
            </div>

            {loadingAttendance ? (
              <p className="text-sm text-muted-foreground">Carregando lista de chamada...</p>
            ) : memberAttendance.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum membro ativo encontrado para este encontro.
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {memberAttendance.map((rec) => {
                  const member = rec.member_id ? memberMap.get(rec.member_id) : null;
                  const name = member?.full_name ?? "Membro";
                  const role = member?.role_title ?? "Membro";

                  return (
                    <li
                      key={rec.id}
                      onClick={() => handleToggle(rec)}
                      className={`flex cursor-pointer items-center justify-between py-3 px-2 rounded-md transition-colors ${rec.present ? "bg-emerald-500/10 font-medium" : "hover:bg-muted/50"
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex size-6 items-center justify-center rounded border transition-colors ${rec.present
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "border-muted-foreground/40 bg-background"
                            }`}
                        >
                          {rec.present && <CheckCircle2 className="size-4" />}
                        </div>
                        <div>
                          <p className="text-sm">{name}</p>
                          <p className="text-xs text-muted-foreground">{role}</p>
                        </div>
                      </div>
                      <Badge variant={rec.present ? "default" : "outline"}>
                        {rec.present ? "Presente" : "Ausente"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Visitors section */}
          <div className="surface-card flex flex-col p-5">
            <div className="flex items-center gap-2 border-b pb-3 mb-4">
              <UserPlus className="size-5 text-primary" />
              <h3 className="font-display text-lg font-semibold">Visitantes do Encontro</h3>
            </div>

            <form onSubmit={handleAddVisitor} className="flex gap-2 mb-4">
              <Input
                placeholder="Nome do visitante..."
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                disabled={addVisitorMutation.isPending}
              />
              <Button size="sm" disabled={addVisitorMutation.isPending}>
                Adicionar
              </Button>
            </form>

            <div className="flex-1 overflow-y-auto">
              {visitorsAttendance.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  Nenhum visitante registrado neste encontro. Adicione acima quem veio pela primeira vez!
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {visitorsAttendance.map((vis) => (
                    <li
                      key={vis.id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-amber-500" />
                        <span>{vis.visitor_name}</span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        title="Remover visitante"
                        onClick={() => deleteRecordMutation.mutate({ data: { attendanceId: vis.id } })}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : !loadingMeetings && meetings.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <Calendar className="mx-auto size-12 text-muted-foreground/50 mb-3" />
          <h3 className="font-display text-xl font-semibold">Comece registrando o encontro desta semana!</h3>
          <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
            Gere a frequência dos membros em poucos cliques, controle faltas e registre visitantes de honra.
          </p>
          <Button className="mt-5" onClick={() => setShowNewMeeting(true)}>
            <Plus className="mr-1.5 size-4" /> Criar Primeiro Encontro
          </Button>
        </div>
      ) : null}

      <ConfirmAction
        open={meetingToDelete !== null}
        onClose={() => setMeetingToDelete(null)}
        title="Excluir reunião de célula?"
        description="Esta reunião e todos os registros de presença serão removidos. Esta ação não pode ser desfeita."
        actionLabel="Excluir Reunião"
        onConfirm={async () => {
          if (meetingToDelete) {
            await deleteMeetingMutation.mutateAsync({ data: { meetingId: meetingToDelete } });
          }
        }}
      />
    </div>
  );
}
