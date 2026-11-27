// ModalAttribution.tsx
import React, { useState } from 'react';
import { BiCalendarCheck } from 'react-icons/bi';

interface ModalDateVirementProps {
    ordreVirement: any;
    onClose: () => void;
    onConfirm: (dateVirement: Date) => void;
}

const ModalDateVirement: React.FC<ModalDateVirementProps> = ({
    ordreVirement,
    onClose,
    onConfirm
}) => {


    const [dateVirement, setDateVirement] = useState<Date | null>(null);

    const handleConfirm = (dateVirement: Date) => {
        onConfirm(dateVirement);
    };


    return (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-lg modal-dialog-centered">
                <div className="modal-content">
                    <div className="modal-header bg-success text-white">
                        <h5 className="modal-title">
                            <BiCalendarCheck className="me-2" />
                            Mise à jour de la date de virement
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                    </div>
                    <div className="modal-body">
                        {/* Informations dossier */}
                        <div className="alert alert-info">
                            <div className="row">
                                <div className="col-md-6">
                                    <strong>Ordre de virement:</strong> {ordreVirement.ref}
                                </div>

                                <div className="col-md-6">
                                    <strong>Montant:</strong> {ordreVirement.montantTotal} Dhs
                                </div>
                                <div className="col-md-6">
                                    <strong>Date de virement:</strong>
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={dateVirement ? dateVirement.toISOString().split('T')[0] : ''}
                                        onChange={(e) => setDateVirement(new Date(e.target.value))}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button className="btn btn-secondary" onClick={onClose}>
                            Annuler
                        </button>
                        <button
                            className="btn btn-success"
                            onClick={() => dateVirement && handleConfirm(dateVirement)}
                            disabled={!dateVirement}
                        >
                            Confirmer la date de virement
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ModalDateVirement;