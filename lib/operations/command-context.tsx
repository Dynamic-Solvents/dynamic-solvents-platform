"use client";
import { createContext } from "react";
export const CommandIdentityContext=createContext<{userId:string;organizationId:string}|null>(null);
