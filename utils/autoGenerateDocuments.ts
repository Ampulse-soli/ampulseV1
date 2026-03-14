import { supabase } from '@/lib/supabase';

/**
 * Auto-génère un enregistrement de bon de réservation dans la table documents
 * après la création d'une réservation.
 */
export async function autoGenerateBonReservation(
  reservationId: number,
  reservationData?: Record<string, unknown>
) {
  try {
    // Trouver le template bon_reservation actif
    const { data: template } = await supabase
      .from('document_templates')
      .select('id')
      .eq('type', 'bon_reservation')
      .eq('statut', 'actif')
      .limit(1)
      .single();

    if (!template) {
      console.warn('Template bon_reservation non trouvé, auto-génération ignorée');
      return;
    }

    // Vérifier qu'un bon n'existe pas déjà pour cette réservation
    const { data: existing } = await supabase
      .from('documents')
      .select('id')
      .eq('reservation_id', reservationId)
      .eq('type', 'bon_reservation')
      .limit(1);

    if (existing && existing.length > 0) return;

    // Enregistrer le document
    await supabase.from('documents').insert({
      template_id: template.id,
      reservation_id: reservationId,
      nom: `Bon de réservation #${reservationId}`,
      type: 'bon_reservation',
      contenu: '',
      variables_remplies: reservationData || {},
      statut: 'genere' as const,
    });

    console.log(`Bon de réservation auto-généré pour la réservation #${reservationId}`);
  } catch (err) {
    console.error('Erreur auto-génération bon de réservation:', err);
  }
}
