import React, { useState, useEffect } from 'react';
import { Search, Filter, ArrowUpDown, ExternalLink, Info, RefreshCw, AlertCircle } from 'lucide-react';

// STEP 1: Replace these with your actual Supabase credentials
// Get these from: Supabase Dashboard > Settings > API
const SUPABASE_URL = 'zkyepvmdqowsvoxbjseb'  // e.g., 'https://abcdefghijklmnop.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpreWVwdm1kcW93c3ZveGJqc2ViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3ODk4MzgsImV4cCI6MjA4NjM2NTgzOH0.B0qgDjQFc62tVlniRS38zIK3ygZ3foLk-VMnbxDn_RA'     // Your "anon public" key

// Simple Supabase client (no npm package needed for basic queries)
class SupabaseClient {
  constructor(url, key) {
    this.url = url;
    this.key = key;
  }

  async query(table, filters = {}) {
    let queryUrl = `${this.url}/rest/v1/${table}?select=*`;
    
    // Add filters
    Object.entries(filters).forEach(([key, value]) => {
      queryUrl += `&${key}=eq.${value}`;
    });

    const response = await fetch(queryUrl, {
      headers: {
        'apikey': this.key,
        'Authorization': `Bearer ${this.key}`
      }
    });

    if (!response.ok) {
      throw new Error(`Error fetching from ${table}: ${response.statusText}`);
    }

    return response.json();
  }

  async queryWithJoin(mainTable, joinConfig) {
    // For joining tables, e.g., politicians with their scores
    let selectFields = '*';
    if (joinConfig) {
      selectFields += `,${joinConfig.table}(*)`;
    }
    
    const queryUrl = `${this.url}/rest/v1/${mainTable}?select=${selectFields}`;

    const response = await fetch(queryUrl, {
      headers: {
        'apikey': this.key,
        'Authorization': `Bearer ${this.key}`
      }
    });

    if (!response.ok) {
      throw new Error(`Error fetching: ${response.statusText}`);
    }

    return response.json();
  }
}

const PoliticianImmigrationScorer = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterParty, setFilterParty] = useState('all');
  const [sortBy, setSortBy] = useState('score');
  const [selectedPolitician, setSelectedPolitician] = useState(null);
  const [politicians, setPoliticians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const supabase = new SupabaseClient(SUPABASE_URL, SUPABASE_KEY);

  // Fetch data from Supabase
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if Supabase credentials are set
      if (SUPABASE_URL === 'YOUR_PROJECT_URL_HERE' || SUPABASE_KEY === 'YOUR_ANON_KEY_HERE') {
        setError('Please update the Supabase credentials in the code (lines 6-7)');
        setLoading(false);
        return;
      }

      // Fetch politicians
      const politiciansData = await supabase.query('politicians');
      
      // Fetch scores for each politician
      const scoresData = await supabase.query('immigration_scores');
      
      // Fetch recent votes
      const votesData = await supabase.query('votes', { policy_category: 'immigration' });

      // Combine the data
      const combinedData = politiciansData.map(pol => {
        const scores = scoresData.find(s => s.politician_id === pol.id) || {};
        const recentVotes = votesData
          .filter(v => v.politician_id === pol.id)
          .sort((a, b) => new Date(b.vote_date) - new Date(a.vote_date))
          .slice(0, 5);

        return {
          id: pol.id,
          name: pol.name,
          party: pol.party,
          electorate: pol.electorate,
          state: pol.state,
          chamber: pol.chamber,
          immigrationScore: scores.overall_score || 0,
          subcategories: {
            offshoreProcessing: { 
              score: scores.offshore_processing_score || 0, 
              stance: getStance(scores.offshore_processing_score), 
              votesCount: votesData.filter(v => v.politician_id === pol.id && v.subcategory === 'offshore_processing').length 
            },
            refugeeIntake: { 
              score: scores.refugee_intake_score || 0, 
              stance: getStance(scores.refugee_intake_score),
              votesCount: votesData.filter(v => v.politician_id === pol.id && v.subcategory === 'refugee_intake').length 
            },
            detentionCentres: { 
              score: scores.detention_centres_score || 0, 
              stance: getStance(scores.detention_centres_score),
              votesCount: votesData.filter(v => v.politician_id === pol.id && v.subcategory === 'detention_centres').length 
            },
            pathwayCitizenship: { 
              score: scores.pathway_citizenship_score || 0, 
              stance: getStance(scores.pathway_citizenship_score),
              votesCount: votesData.filter(v => v.politician_id === pol.id && v.subcategory === 'pathway_citizenship').length 
            },
            borderProtection: { 
              score: scores.border_protection_score || 0, 
              stance: getStance(scores.border_protection_score),
              votesCount: votesData.filter(v => v.politician_id === pol.id && v.subcategory === 'border_protection').length 
            }
          },
          recentVotes: recentVotes.map(v => ({
            bill: v.bill_name,
            vote: v.vote_choice,
            date: v.vote_date
          }))
        };
      });

      setPoliticians(combinedData);
      setLoading(false);
    } catch (err) {
      console.error('Error loading data:', err);
      setError(err.message);
      setLoading(false);
    }
  };

  const getStance = (score) => {
    if (score === null || score === undefined) return 'No data';
    if (score >= 90) return 'Strongly For';
    if (score >= 70) return 'Supportive';
    if (score >= 40) return 'Mixed';
    if (score >= 20) return 'Against';
    return 'Strongly Against';
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-lime-500';
    if (score >= 40) return 'bg-yellow-500';
    if (score >= 20) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getPartyColor = (party) => {
    const colors = {
      'Labor': 'bg-red-600',
      'Liberal': 'bg-blue-600',
      'Greens': 'bg-green-600',
      'One Nation': 'bg-orange-600',
      'Independent': 'bg-gray-600'
    };
    return colors[party] || 'bg-gray-600';
  };

  const filteredPoliticians = politicians
    .filter(p => 
      (filterParty === 'all' || p.party === filterParty) &&
      (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
       p.electorate.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .sort((a, b) => {
      if (sortBy === 'score') return b.immigrationScore - a.immigrationScore;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'party') return a.party.localeCompare(b.party);
      return 0;
    });

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-8 flex items-center justify-center">
        <div className="max-w-2xl bg-red-900/30 border border-red-700 rounded-lg p-8">
          <div className="flex items-start gap-4">
            <AlertCircle className="w-8 h-8 text-red-400 flex-shrink-0" />
            <div>
              <h2 className="text-2xl font-bold mb-2">Configuration Error</h2>
              <p className="text-red-200 mb-4">{error}</p>
              <div className="bg-slate-800 rounded p-4 text-sm">
                <p className="font-semibold mb-2">To fix this:</p>
                <ol className="list-decimal list-inside space-y-1 text-slate-300">
                  <li>Open the politician-scorer-with-supabase.jsx file</li>
                  <li>Find lines 6-7 at the top of the file</li>
                  <li>Replace YOUR_PROJECT_URL_HERE with your Supabase project URL</li>
                  <li>Replace YOUR_ANON_KEY_HERE with your Supabase anon key</li>
                  <li>Save the file and refresh</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2">Australian Politician Immigration Tracker</h1>
              <p className="text-slate-300">Real-time data from Supabase database</p>
            </div>
            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 px-4 py-2 rounded-lg transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
          
          <div className="mt-4 p-4 bg-green-900/30 border border-green-700 rounded-lg flex items-start gap-3">
            <Info className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <p className="font-semibold mb-1">✅ Connected to Supabase!</p>
              <p className="text-slate-300">This is now pulling real data from your database. Add more politicians in the Supabase dashboard to see them appear here.</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <RefreshCw className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-500" />
              <p className="text-slate-400">Loading politicians from database...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Controls */}
            <div className="bg-slate-800 rounded-lg p-6 mb-6 shadow-xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Search by name or electorate..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <select
                    value={filterParty}
                    onChange={(e) => setFilterParty(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    <option value="all">All Parties</option>
                    <option value="Labor">Labor</option>
                    <option value="Liberal">Liberal</option>
                    <option value="Greens">Greens</option>
                    <option value="One Nation">One Nation</option>
                    <option value="Independent">Independent</option>
                  </select>
                </div>

                <div className="relative">
                  <ArrowUpDown className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-700 border border-slate-600 rounded-lg focus:outline-none focus:border-blue-500 appearance-none"
                  >
                    <option value="score">Sort by Score</option>
                    <option value="name">Sort by Name</option>
                    <option value="party">Sort by Party</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Politicians Grid */}
            {filteredPoliticians.length === 0 ? (
              <div className="bg-slate-800 rounded-lg p-12 text-center">
                <p className="text-slate-400 text-lg">No politicians found. Try adjusting your filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {filteredPoliticians.map(politician => (
                  <div
                    key={politician.id}
                    className="bg-slate-800 rounded-lg p-6 shadow-xl hover:shadow-2xl transition-all cursor-pointer border border-slate-700 hover:border-blue-500"
                    onClick={() => setSelectedPolitician(politician)}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-xl font-bold">{politician.name}</h3>
                        <p className="text-slate-400 text-sm">{politician.electorate}, {politician.state}</p>
                        <p className="text-slate-500 text-xs">{politician.chamber}</p>
                      </div>
                      <span className={`${getPartyColor(politician.party)} px-3 py-1 rounded-full text-xs font-semibold`}>
                        {politician.party}
                      </span>
                    </div>

                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold">Immigration Score</span>
                        <span className="text-2xl font-bold">{politician.immigrationScore}/100</span>
                      </div>
                      <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-full ${getScoreColor(politician.immigrationScore)} transition-all duration-500`}
                          style={{ width: `${politician.immigrationScore}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {Object.entries(politician.subcategories).slice(0, 4).map(([key, data]) => (
                        <div key={key} className="bg-slate-700/50 rounded p-2">
                          <div className="font-semibold text-slate-300 capitalize">
                            {key.replace(/([A-Z])/g, ' $1').trim()}
                          </div>
                          <div className="text-slate-400">{data.stance}</div>
                        </div>
                      ))}
                    </div>

                    <button className="mt-4 w-full bg-blue-600 hover:bg-blue-700 py-2 rounded-lg text-sm font-semibold transition-colors">
                      View Details
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Modal for detailed view */}
        {selectedPolitician && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50" onClick={() => setSelectedPolitician(null)}>
            <div className="bg-slate-800 rounded-lg p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-3xl font-bold">{selectedPolitician.name}</h2>
                  <p className="text-slate-400">{selectedPolitician.electorate}, {selectedPolitician.state}</p>
                  <span className={`${getPartyColor(selectedPolitician.party)} px-3 py-1 rounded-full text-xs font-semibold inline-block mt-2`}>
                    {selectedPolitician.party}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedPolitician(null)}
                  className="text-slate-400 hover:text-white text-2xl"
                >
                  ×
                </button>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-bold mb-3">Overall Immigration Score</h3>
                <div className="bg-slate-700 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-3xl font-bold">{selectedPolitician.immigrationScore}/100</span>
                    <span className="text-slate-400">
                      {selectedPolitician.immigrationScore >= 70 ? 'Pro-Immigration' :
                       selectedPolitician.immigrationScore >= 40 ? 'Moderate' : 'Restrictive'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-600 rounded-full h-4 overflow-hidden">
                    <div
                      className={`h-full ${getScoreColor(selectedPolitician.immigrationScore)}`}
                      style={{ width: `${selectedPolitician.immigrationScore}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mb-6">
                <h3 className="text-xl font-bold mb-3">Policy Breakdown</h3>
                <div className="space-y-3">
                  {Object.entries(selectedPolitician.subcategories).map(([key, data]) => (
                    <div key={key} className="bg-slate-700 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-semibold capitalize">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </span>
                        <div className="text-right">
                          <span className="font-bold">{data.score}/100</span>
                          <span className="text-slate-400 text-sm ml-2">({data.votesCount} votes)</span>
                        </div>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-2 overflow-hidden mb-1">
                        <div
                          className={`h-full ${getScoreColor(data.score)}`}
                          style={{ width: `${data.score}%` }}
                        />
                      </div>
                      <div className="text-sm text-slate-400">{data.stance}</div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedPolitician.recentVotes && selectedPolitician.recentVotes.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-xl font-bold mb-3">Recent Votes</h3>
                  <div className="space-y-2">
                    {selectedPolitician.recentVotes.map((vote, idx) => (
                      <div key={idx} className="bg-slate-700 rounded-lg p-4 flex justify-between items-center">
                        <div>
                          <div className="font-semibold">{vote.bill}</div>
                          <div className="text-sm text-slate-400">{vote.date}</div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                          vote.vote === 'Yes' ? 'bg-green-600' : vote.vote === 'No' ? 'bg-red-600' : 'bg-gray-600'
                        }`}>
                          {vote.vote}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <a
                href="https://theyvoteforyou.org.au/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-700 py-3 rounded-lg font-semibold transition-colors"
              >
                View Full Record on TheyVoteForYou
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PoliticianImmigrationScorer;
