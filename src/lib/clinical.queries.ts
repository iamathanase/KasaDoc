import { queryOptions } from "@tanstack/react-query";
import { getPatient, getVisitHistory, listPatients, listQueue } from "./clinical.functions";
export const patientsOptions = (search = "", page = 0) => queryOptions({ queryKey: ["private-patients", search, page], queryFn: () => listPatients({ data: { search, page } }) });
export const patientOptions = (patientId: string) => queryOptions({ queryKey: ["private-patient", patientId], queryFn: () => getPatient({ data: { patientId } }) });
export const historyOptions = (patientId: string, page = 0) => queryOptions({ queryKey: ["private-history", patientId, page], queryFn: () => getVisitHistory({ data: { patientId, page } }) });
export const queueOptions = () => queryOptions({ queryKey: ["queue"], queryFn: () => listQueue(), refetchInterval: 60000 });
