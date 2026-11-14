type IncidentCategory =
    | 'BLOCKING_VEHICLE'
    | 'LIGHTS_ON'
    | 'VEHICLE_DAMAGE'
    | 'FOUND_ITEM'
    | 'VEHICLE_PROBLEM'
    | 'CONTACT_DRIVER'
    | 'EMERGENCY'
    | 'OTHER';

type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

interface ClassificationResult {
    category: IncidentCategory;
    severity: IncidentSeverity;
    summary: string;
}

// Checked in order; first category whose keywords match wins.
const CATEGORY_KEYWORDS: { category: IncidentCategory; keywords: string[] }[] = [
    {
        category: 'EMERGENCY',
        keywords: ['fire', 'smoke', 'explod', 'injur', 'bleeding', 'accident', 'crash', 'collision',
            'trapped', 'stuck inside', 'medical', 'ambulance', 'gas leak', 'burning'],
    },
    {
        category: 'VEHICLE_DAMAGE',
        keywords: ['scratch', 'dent', 'damage', 'broke', 'broken', 'shattered', 'crack', 'hit my car',
            'hit and run', 'paint'],
    },
    {
        category: 'BLOCKING_VEHICLE',
        keywords: ["can't move", 'cannot move', 'blocking', 'blocked', 'in my way', 'driveway',
            'exit blocked', 'parked behind', 'double park'],
    },
    {
        category: 'LIGHTS_ON',
        keywords: ['lights on', 'headlight', 'left the lights', 'battery dying', 'interior light'],
    },
    {
        category: 'VEHICLE_PROBLEM',
        keywords: ['flat tire', 'flat tyre', 'engine', 'overheating', "won't start", 'wont start',
            'alarm going off', 'horn stuck', 'smoke coming from'],
    },
    {
        category: 'FOUND_ITEM',
        keywords: ['found', 'left behind', 'forgot', 'wallet', 'phone inside', 'bag inside', 'keys inside'],
    },
    {
        category: 'CONTACT_DRIVER',
        keywords: ['need to talk', 'please call', 'contact you', 'reach the driver', 'question about'],
    },
];

const URGENCY_KEYWORDS = ['urgent', 'asap', 'please hurry', 'right now', 'immediately'];

/**
 * Lightweight keyword-based classifier: no external API or trained model, just
 * reacts to the reporter's actual text. Stands in for createIncident's prior
 * hardcoded mock (category: 'OTHER', severity: 'MEDIUM') until a trained/LLM
 * classifier replaces it.
 */
export const classifyIncident = (description: string): ClassificationResult => {
    const text = (description || '').toLowerCase();

    const matched = CATEGORY_KEYWORDS.find(({ keywords }) =>
        keywords.some((keyword) => text.includes(keyword))
    );
    const category: IncidentCategory = matched?.category ?? 'OTHER';

    let severity: IncidentSeverity;
    if (category === 'EMERGENCY') {
        severity = 'CRITICAL';
    } else if (category === 'VEHICLE_DAMAGE' || category === 'BLOCKING_VEHICLE' || category === 'VEHICLE_PROBLEM') {
        severity = URGENCY_KEYWORDS.some((keyword) => text.includes(keyword)) ? 'HIGH' : 'MEDIUM';
    } else {
        severity = 'LOW';
    }

    const trimmed = (description || '').trim().replace(/\s+/g, ' ');
    const summary = trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;

    return { category, severity, summary };
};
