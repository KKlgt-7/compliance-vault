// Copyright (c) 2026 KKlgt-7. All rights reserved.
// Licensed under the GNU Affero General Public License (AGPLv3).

import React, { useState, useEffect } from 'react';

export default function DpoConsole({ actor }) {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusMessage, setStatusMessage] = useState('');

    // 1. CARICAMENTO DEI DATI DALLA BLOCKCHAIN (QUERY)
    const fetchAuditLogs = async () => {
        try {
            setLoading(true);
            // Richiama la funzione deterministica verify_chain del canister Motoko
            const logData = await actor.verify_chain();
            setEvents(logData);
        } catch (error) {
            console.error("Errore nel recupero della catena di log:", error);
            setStatusMessage("Impossibile caricare i log di compliance.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (actor) { fetchAuditLogs(); }
    }, [actor]);

    // 2. ART. 17 GDPR - PROPOSTA CANCELLAZIONE (MUTATION)
    const handleProposeErasure = async (eventId) => {
        try {
            setStatusMessage(`Invio richiesta di cancellazione per l'evento ID: ${eventId.toString()}...`);
            // Invia la proposta vincolata al ruolo DPO sul canister (eventId gestito come BigInt/Nat)
            const response = await actor.propose_erasure(eventId);
            setStatusMessage(response);
            fetchAuditLogs(); // Aggiorna la lista visiva on-chain
        } catch (error) {
            setStatusMessage("Errore: Solo un DPO autorizzato può eseguire questa azione.");
        }
    };

    // 3. EXPORT EVIDENZA PER REGISTRO TRATTAMENTI (DPIA)
    const handleExportJson = () => {
        // Conversione sicura dei BigInt in stringhe prima della serializzazione JSON
        const safeEvents = JSON.parse(
            JSON.stringify(events, (key, value) => typeof value === 'bigint' ? value.toString() : value, 2)
        );
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(safeEvents, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `DPIA_Evidence_Export_${new Date().toISOString().split('T')[0]}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        setStatusMessage("Esportazione JSON completata con successo.");
    };

    return (
        <div style={{ padding: '24px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto', color: '#111827' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '2px solid #E5E7EB', paddingBottom: '16px' }}>
                <div>
                    <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: 0 }}>Pannello di Controllo DPO</h1>
                    <p style={{ color: '#6B7280', margin: '4px 0 0 0' }}>Monitoraggio conformità GDPR e NIS2 su Canister Immutabile</p>
                </div>
                <button 
                    onClick={handleExportJson}
                    disabled={events.length === 0}
                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', padding: '10px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}
                >
                    Esporta JSON per DPIA
                </button>
            </div>

            {statusMessage && (
                <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1E40AF', padding: '12px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px' }}>
                    {statusMessage}
                </div>
            )}

            {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#6B7280' }}>Caricamento del registro on-chain...</div>
            ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #E5E7EB', borderRadius: '8px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                        <thead style={{ backgroundColor: '#F9FAFB', borderBottom: '1px solid #E5E7EB' }}>
                            <tr>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>ID Evento</th>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Finalità (Purpose)</th>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Severità</th>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Payload Dato</th>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Hash Storico</th>
                                <th style={{ padding: '12px 16px', fontWeight: '600' }}>Azioni Art. 17</th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.map((ev) => {
                                // Conversione esplicita in stringa per evitare bug di rendering delle chiavi
                                const stringId = ev.id.toString(); 
                                const shortHash = ev.payloadHash ? `${ev.payloadHash.substring(0, 10)}...` : 'N/A';

                                return (
                                    <tr key={stringId} style={{ borderBottom: '1px solid #E5E7EB' }}>
                                        <td style={{ padding: '12px 16px', fontWeight: '500' }}>{stringId}</td>
                                        <td style={{ padding: '12px 16px' }}>{ev.purpose}</td>
                                        <td style={{ padding: '12px 16px' }}>
                                            <span style={{ padding: '2px 8px', borderRadius: '9999px', fontSize: '12px', fontWeight: '500', backgroundColor: ev.severity === 'HIGH' ? '#FEE2E2' : '#FEF3C7', color: ev.severity === 'HIGH' ? '#991B1B' : '#92400E' }}>
                                                {ev.severity}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px 16px', fontFamily: 'monospace', color: ev.payload === '[ERASED]' ? '#9CA3AF' : '#111827' }}>
                                            {ev.payload}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', color: '#4B5563' }}>
                                            {shortHash}
                                        </td>
                                        <td style={{ padding: '12px 16px' }}>
                                            {ev.payload !== '[ERASED]' ? (
                                                <button 
                                                    onClick={() => handleProposeErasure(ev.id)} // Passa direttamente l'oggetto Nat/BigInt nativo
                                                    style={{ backgroundColor: '#DC2626', color: '#FFFFFF', border: 'none', padding: '6px 12px', borderRadius: '4px', fontSize: '12px', fontWeight: '500', cursor: 'pointer' }}
                                                >
                                                    Richiedi Oblio
                                                </button>
                                            ) : (
                                                <span style={{ color: '#10B981', fontWeight: '500', fontSize: '12px' }}>Cancellato</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

