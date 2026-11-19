import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Calendar, CheckCircle2, UserCheck, UserX, UserPlus, Trash2, Plus, Users } from "lucide-react";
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
} from "@/lib/attendance.functions";
import type { CellMeeting, CellAttendance } from "@/lib/attendance.types";
import type { AdminMember } from "@/lib/cell-data";
import { ConfirmAction } from "@/components/ConfirmAction";

interface AttendanceTabProps {
  isMaster: boolean;
  members: AdminMember[];
}

export function AttendanceTab({ isMaster, members }: AttendanceTabProps) {
  const qc = useQueryClient();
  const getMeetingsFn = useServerFn(listMeetings);
  const createMeetingFn = useServerFn(createMeeting);
  const getAttendanceFn = useServerFn(getMeetingAttendance);
  const toggleAttendanceFn = useServerFn(toggleAttendance);
  const addVisitorFn = useServerFn(addVisitorAttendance);
  const deleteRecordFn = useServerFn(deleteAttendanceRecord);
  const deleteMeetingFn = useServerFn(deleteMeeting);

  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [showNewMeeting, setShowNewMeeting] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [meetingToDelete, setMeetingToDelete] = useState<string | null>(null);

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
      toast.success("Reunião de célula criada com sucesso!");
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
    return new Map(members.map((m) => [m.id, m]));
  }, [members]);

  const memberAttendance = useMemo(() => {
    return attendanceRecords.filter((a) => !a.is_visitor);
  }, [attendanceRecords]);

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

  const handleCreateMeeting = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const date = String(fd.get("date") ?? "").trim();
    if (!date) {
      toast.error("Informe a data da reunião");
      return;
    }
    createMutation.mutate({
      data: {
        date,
        topic: String(fd.get("topic") ?? "").trim() || null,
        location: String(fd.get("location") ?? "").trim() || null,
        notes: String(fd.get("notes") ?? "").trim() || null,
      },
    });
  };

  const handleToggle = (record: CellAttendance) => {
    toggleMutation.mutate({
      data: {
        attendanceId: record.id,
        present: !record.present,
      },
    });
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

  return (
    <div className="grid gap-6">
      {/* Header controls: select meeting or new meeting */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Calendar className="size-5 text-primary" />
          <span className="font-semibold text-sm">Reunião da Célula:</span>
          {loadingMeetings ? (
            <span className="text-sm text-muted-foreground">Carregando reuniões...</span>
          ) : meetings.length > 0 ? (
            <Select
              value={activeMeetingId ?? ""}
              onValueChange={(val) => {
                setSelectedMeetingId(val);
                setShowNewMeeting(false);
              }}
            >
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Selecione a data..." />
              </SelectTrigger>
              <SelectContent>
                {meetings.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.date.split("-").reverse().join("/")} {m.topic ? `— ${m.topic}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-sm text-muted-foreground">Nenhuma reunião registrada ainda.</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {currentMeeting && (
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => setMeetingToDelete(currentMeeting.id)}
            >
              <Trash2 className="mr-1.5 size-4" />
              Excluir Reunião
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setShowNewMeeting((v) => !v)}
            variant={showNewMeeting ? "secondary" : "default"}
          >
            <Plus className="mr-1.5 size-4" />
            {showNewMeeting ? "Fechar Formulário" : "Nova Reunião"}
          </Button>
        </div>
      </div>

      {/* New Meeting Form */}
      {showNewMeeting && (
        <form
          onSubmit={handleCreateMeeting}
          className="surface-card grid gap-4 border-2 border-primary/20 p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">Registrar Nova Reunião de Célula</h3>
            <Badge variant="outline">Sábado da Célula</Badge>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label>Data do Encontro *</Label>
              <Input
                name="date"
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Tema Ministrado</Label>
              <Input name="topic" placeholder="Ex: O poder da unidade" />
            </div>
            <div className="grid gap-1.5">
              <Label>Local</Label>
              <Input name="location" placeholder="Casa de Paz / Anfitrião" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Observações / Pedidos de Oração</Label>
            <Textarea
              name="notes"
              rows={2}
              placeholder="Testemunhos, decisões de fé ou recados especiais..."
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
              {createMutation.isPending ? "Criando..." : "Salvar Reunião"}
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
                Nenhum membro ativo encontrado para esta reunião.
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
                      className={`flex cursor-pointer items-center justify-between py-3 px-2 rounded-md transition-colors ${
                        rec.present ? "bg-emerald-500/10 font-medium" : "hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex size-6 items-center justify-center rounded border transition-colors ${
                            rec.present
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
              <h3 className="font-display text-lg font-semibold">Visitantes da Noite</h3>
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
                  Nenhum visitante registrado nesta reunião. Adicione acima quem veio pela primeira vez!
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
          <h3 className="font-display text-xl font-semibold">Comece registrando a reunião desta semana!</h3>
          <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
            Gere a frequência dos membros em poucos cliques, controle faltas e registre visitantes de honra.
          </p>
          <Button className="mt-5" onClick={() => setShowNewMeeting(true)}>
            <Plus className="mr-1.5 size-4" /> Criar Primeira Reunião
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
