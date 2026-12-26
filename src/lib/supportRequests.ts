import { supabase } from '@/integrations/supabase/client';

/** Opens a support ticket with a first message, the same way SupportWidget does. */
export async function createSupportTicket(userId: string, subject: string, message: string) {
    const { data: ticket, error } = await (supabase as any)
        .from('support_tickets')
        .insert([{ user_id: userId, subject, has_unread_user_reply: true }])
        .select()
        .single();
    if (error) throw error;

    const { error: messageError } = await (supabase as any)
        .from('support_messages')
        .insert([{ ticket_id: ticket.id, sender_id: userId, sender_type: 'user', message }]);
    if (messageError) throw messageError;

    return ticket;
}
