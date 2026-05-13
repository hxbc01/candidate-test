class BeamAnalysis {
  
    static analyzer = class {
        /**
         * @param {Object} params - Configuration parameters
         * @param {number} params.load - Distributed load (kN/m)
         * @param {number} params.span - Beam span (m)
         * @param {number} params.ei - Flexural rigidity (N-mm²)
         * @param {number} params.points - Number of calculation points (default: 11)
         * @param {number} params.amplification - Amplification factor for deflection (default: 1)
         * @returns {Object} Results containing x, shearForce, bendingMoment, deflection arrays
         */
        static simplySupported(params) {
            const {
                load = 20,
                span = 8,
                ei = 3.15e12,
                points = 11,
                amplification = 1
            } = params;

            const results = {
                x: [],
                shearForce: [],
                bendingMoment: [],
                deflection: [],
                maxMoment: 0,
                maxDeflection: 0
            };

            const step = span / (points - 1);
            const eiKNm2 = ei / 1e9; 

            for (let i = 0; i < points; i++) {
                const x = i * step;
                const shearForce = load * (span / 2 - x);
                
                // Bending moment: M(x) = -w * x/2 * (L - x)
                // For simply supported: M(x) = w * x * (L - x) / 2
                const bendingMoment = load * x * (span - x) / 2;
                
                // Deflection: δ(x) = -w*x/(24*EI) * (L³ - 2*L*x² + x³) * amplification * 1000
                // Converted to mm
                const xMeters = x;
                const deflection = -(load * xMeters / (24 * eiKNm2)) * 
                    (Math.pow(span, 3) - 2 * span * Math.pow(xMeters, 2) + Math.pow(xMeters, 3)) * 
                    amplification * 1000; // mm
                
                results.x.push(x);
                results.shearForce.push(parseFloat(shearForce.toFixed(4)));
                results.bendingMoment.push(parseFloat(bendingMoment.toFixed(4)));
                results.deflection.push(parseFloat(deflection.toFixed(4)));
            }

            results.maxMoment = Math.max(...results.bendingMoment);
            results.maxDeflection = Math.min(...results.deflection);

            return results;
        }

        /**
         * Analyze a continuous beam with two unequal spans and uniformly distributed load
         * @param {Object} params - Configuration parameters
         * @param {number} params.load - Distributed load (kN/m)
         * @param {number} params.span1 - First span length (m)
         * @param {number} params.span2 - Second span length (m)
         * @param {number} params.ei - Flexural rigidity (N-mm²)
         * @param {number} params.points - Number of calculation points (default: 21)
         * @param {number} params.amplification - Amplification factor for deflection (default: 1)
         * @returns {Object} Results containing x, shearForce, bendingMoment, deflection arrays
         */
        static continuousBeam(params) {
            const {
                load = 28.86,
                span1 = 4,
                span2 = 5,
                ei = 3.15e12,
                points = 21,
                amplification = 1
            } = params;

            const L1 = span1;
            const L2 = span2;
            const totalSpan = L1 + L2;
            const eiKNm2 = ei / 1e9; // Convert N-mm² to kN-m²

            // Three-moment theorem for continuous beam
            // Support moment at middle support (hogging moment - negative)
            const M1 = -(load * (L1 * L1 * L1 + L2 * L2 * L2)) / (8 * (L1 + L2));
            
            // Reactions at supports - correct formulation for continuous beam
            const R1 = (load * L1) / 2 + M1 / L1;
            const R3 = (load * L2) / 2 + M1 / L2;
            const R2 = load * (L1 + L2) - R1 - R3;

            const results = {
                x: [],
                shearForce: [],
                bendingMoment: [],
                deflection: [],
                reactions: { R1, R2, R3, M1 },
                maxMomentPositive: 0,
                maxMomentNegative: 0,
                maxDeflection: 0
            };

            const step = totalSpan / (points - 1);

            for (let i = 0; i < points; i++) {
                const x = i * step;
                let shearForce = 0;
                let bendingMoment = 0;
                let deflection = 0;

                if (x <= L1) {
                    // First span (0 to L1)
                    shearForce = R1 - load * x;
                    bendingMoment = R1 * x - (load * x * x) / 2;
                    
                    // Deflection for first span: δ = -(w*x/(24*EI)) * (L₁³ - 2*L₁*x² + x³) + (M1*x²/(6*EI)) * (1 - x/L1)
                    const term1 = -(load * x / (24 * eiKNm2)) * 
                        (Math.pow(L1, 3) - 2 * L1 * Math.pow(x, 2) + Math.pow(x, 3));
                    const term2 = (M1 * Math.pow(x, 2) / (6 * eiKNm2)) * (1 - x / L1);
                    deflection = (term1 + term2) * amplification * 1000; // Convert to mm
                    
                } else {
                    // Second span (L1 to L1+L2)
                    const x2 = x - L1; // distance from middle support
                    const remainingSpan = L2 - x2; // distance to right end
                    
                    // Shear force: V(x) = R1 + R2 - load*x (measured from left)
                    shearForce = R1 + R2 - load * x;
                    
                    // Bending moment: measured from right support
                    bendingMoment = R3 * remainingSpan - (load * remainingSpan * remainingSpan) / 2;
                    
                    // Deflection for second span: δ = -(w*x2/(24*EI)) * (L₂³ - 2*L₂*x2² + x2³) + (M1*x2²/(6*EI)) * (1 - x2/L2)
                    const term1 = -(load * x2 / (24 * eiKNm2)) * 
                        (Math.pow(L2, 3) - 2 * L2 * Math.pow(x2, 2) + Math.pow(x2, 3));
                    const term2 = (M1 * Math.pow(x2, 2) / (6 * eiKNm2)) * (1 - x2 / L2);
                    deflection = (term1 + term2) * amplification * 1000; // Convert to mm
                }

                results.x.push(parseFloat(x.toFixed(4)));
                results.shearForce.push(parseFloat(shearForce.toFixed(4)));
                results.bendingMoment.push(parseFloat(bendingMoment.toFixed(4)));
                results.deflection.push(parseFloat(deflection.toFixed(4)));
            }

            results.maxMomentPositive = Math.max(...results.bendingMoment);
            results.maxMomentNegative = Math.min(...results.bendingMoment);
            results.maxDeflection = Math.min(...results.deflection);

            return results;
        }

        /**
         * Calculate maximum deflection point for a simply supported beam
         * @param {Object} params - Configuration parameters
         * @returns {Object} Position and value of maximum deflection
         */
        static maxDeflectionPoint(params) {
            const results = this.simplySupported({ ...params, points: 101 });
            const minIndex = results.deflection.indexOf(Math.min(...results.deflection));
            return {
                position: results.x[minIndex],
                value: results.deflection[minIndex]
            };
        }

        /**
         * Generate dense results for smooth plotting
         * @param {Object} params - Configuration parameters
         * @param {string} params.type - 'simple' or 'continuous'
         * @returns {Object} Dense results with many points for smooth curves
         */
        static plotData(params) {
            const { type = 'simple', ...rest } = params;
            const denseParams = { ...rest, points: 101 };
            
            if (type === 'continuous') {
                return this.continuousBeam(denseParams);
            } else {
                return this.simplySupported(denseParams);
            }
        }
    };
}

// Export for use in browsers and Node.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BeamAnalysis;
}
