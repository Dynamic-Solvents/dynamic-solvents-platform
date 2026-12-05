import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DriverWorkspace } from "../DriverWorkspace";
import "../driver.css";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Driver movement",robots:{index:false,follow:false},referrer:"no-referrer"};

export default function DriverPage(){
  if(process.env.DRIVER_WORKSPACE_ENABLED!=="1") notFound();
  return <DriverWorkspace/>;
}
