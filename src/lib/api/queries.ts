import { queryOptions } from "@tanstack/react-query";
import { getPatient, getVisitHistory, listPatients, listQueue } from "./clinical";
import { getProfile } from "./profile";

export const profileOptions = () =>
  queryOptions({
    queryKey: ["clinician-profile"],
    queryFn: () => getProfile(),
  });

export const patientsOptions = (search = "", page = 0) =>
  queryOptions({
    queryKey: ["private-patients", search, page],
    queryFn: () => listPatients(search, page),
  });

export const patientOptions = (patientId: string) =>
  queryOptions({
    queryKey: ["private-patient", patientId],
    queryFn: () => getPatient(patientId),
  });

export const historyOptions = (patientId: string, page = 0) =>
  queryOptions({
    queryKey: ["private-history", patientId, page],
    queryFn: () => getVisitHistory(patientId, page),
  });

export const queueOptions = () =>
  queryOptions({
    queryKey: ["queue"],
    queryFn: () => listQueue(),
    refetchInterval: 60000,
  });
