"use client";
import {BookingThreadDisclosure} from "../../client/bookings/BookingThread";
export function BookingConversation({bookingId}:{bookingId:string}){return <BookingThreadDisclosure key={bookingId} bookingId={bookingId} workspace="operations"/>;}
