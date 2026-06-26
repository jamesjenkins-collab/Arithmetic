import React from 'react';
import { YEAR_CONFIGS } from '../utils/generators';

export function Controls({ settings, setSettings, onGenerate }) {
    const activeSkills = YEAR_CONFIGS[settings.yearGroup || 6]?.skills || ["all"];
    const isAll = activeSkills.includes("all");

    const handleChange = (e) => {
        const { id, value, selectedOptions } = e.target;
        if (id === 'skillSelect') {
            const vals = Array.from(selectedOptions).map(o => o.value);
            setSettings(prev => ({ ...prev, skills: vals }));
        } else {
            setSettings(prev => ({ ...prev, [id]: value }));
        }
    };

    const skillOptions = [
        { value: "place", label: "Place Value / Partitioning" },
        { value: "addsub", label: "Addition & Subtraction" },
        { value: "mult_short", label: "Multiplication – short (3×1)" },
        { value: "mult_long", label: "Multiplication – long (4×2)" },
        { value: "div_short", label: "Division – short" },
        { value: "div_long", label: "Division – long (4-digit ÷ 2-digit)" },
        { value: "equations", label: "Missing Number / Inverse" },
        { value: "scale10s", label: "× / ÷ by 10, 100, 1000" },
        { value: "frac_addsub", label: "Fractions – add/subtract" },
        { value: "frac_xfrac", label: "Fractions – multiply two fractions" },
        { value: "frac_div_int", label: "Fractions – divide fraction by integer" },
        { value: "frac_xdiv_int", label: "Fractions – × / ÷ by integer" },
        { value: "frac_of", label: "Fraction of an amount" },
        { value: "dec_ops", label: "Decimals – + / −" },
        { value: "dec_times_int", label: "Decimals – × integer" },
        { value: "fdp", label: "F ↔ D ↔ % conversions" },
        { value: "percent", label: "Percent of an amount" },
        { value: "bodmas", label: "Order of Operations (BODMAS)" },
    ];

    return (
        <div className="controls">
            <div>
                <label htmlFor="yearGroup" style={{ display: 'block', marginBottom: '4px', fontWeight: '500' }}>Year Group:</label>
                <select id="yearGroup" value={settings.yearGroup || 6} onChange={handleChange}>
                    <option value="3">Year 3</option>
                    <option value="4">Year 4</option>
                    <option value="5">Year 5</option>
                    <option value="6">Year 6 (SATs)</option>
                </select>
            </div>

            <div>
                <label htmlFor="skillSelect" style={{ display: 'block', marginBottom: '4px', fontWeight: '500' }}>Skill set(s):</label>
                <select id="skillSelect" multiple value={settings.skills} onChange={handleChange}>
                    <option value="all">SATs Mix (All Skills)</option>
                    {settings.yearGroup == 6 && <option value="paper">Full SATs Paper (36 Qs)</option>}
                    {skillOptions.filter(opt => isAll || activeSkills.includes(opt.value)).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            </div>


            <div>
                <label htmlFor="count" style={{ display: 'block', marginBottom: '4px', fontWeight: '500' }}>Questions:</label>
                <select id="count" value={settings.count} onChange={handleChange}>
                    <option value="10">10</option>
                    <option value="15">15</option>
                    <option value="20">20</option>
                    <option value="30">30</option>
                    <option value="36">36 (SATs)</option>
                </select>
            </div>

            <div>
                <label htmlFor="timeLimit" style={{ display: 'block', marginBottom: '4px', fontWeight: '500' }}>Time Limit:</label>
                <select id="timeLimit" value={settings.timeLimit || "off"} onChange={handleChange}>
                    <option value="off">No Limit</option>
                    <option value="5">5 Minutes</option>
                    <option value="10">10 Minutes</option>
                    <option value="20">20 Minutes</option>
                    <option value="30">30 Minutes (SATs)</option>
                </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', padding: '0 16px', borderRadius: '10px', height: '46px' }}>
                <input
                    type="checkbox"
                    id="testMode"
                    checked={settings.testMode || false}
                    onChange={(e) => setSettings(prev => ({ ...prev, testMode: e.target.checked }))}
                    style={{ width: '20px', height: '20px', marginRight: '8px', cursor: 'pointer' }}
                />
                <label htmlFor="testMode" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '15px' }}>Test Mode</label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', padding: '0 16px', borderRadius: '10px', height: '46px' }}>
                <input
                    type="checkbox"
                    id="ignoreUnanswered"
                    checked={settings.ignoreUnanswered || false}
                    onChange={(e) => setSettings(prev => ({ ...prev, ignoreUnanswered: e.target.checked }))}
                    style={{ width: '20px', height: '20px', marginRight: '8px', cursor: 'pointer' }}
                />
                <label htmlFor="ignoreUnanswered" style={{ marginBottom: 0, cursor: 'pointer', fontSize: '15px' }} title="Exclude empty answers from the total score calculation">Ignore Empty</label>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="primary" onClick={onGenerate}>Generate New</button>
            </div>
        </div>
    );
}
