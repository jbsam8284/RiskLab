/* RiskLab ready-made registers.
   Each template sets a time span, a cost scale and a set of typical risks with likely actions.
   Levels, costs and owners are examples only, for the user to replace.
   Risk: [name, category, owner, cause, effect, L, I, strategy, actions, rL, rI]
   Action: [what, owner, cost, status]  (status: planned, doing, done) */
(function (root) {
  'use strict';

  root.RLTemplates = [
    {
      id: 'event', title: 'College event', mark: '★', money: 0.2, period: 'the event',
      blurb: 'A fest, seminar or sports meet: weather, crowd, sponsors, power and food.',
      risks: [
        ['Heavy rain on the day', 'Weather', 'Event convener', 'Monsoon showers on an open-air venue', 'Programmes cut short, equipment wet, low turnout', 3, 4, 'reduce',
          [['Book a covered stage and tent for the main area', 'Event convener', 25000, 'planned']], 3, 2],
        ['Sponsor pulls out', 'Finance', 'Treasurer', 'Sponsor changes budget late', 'Shortfall in prize money and printing', 2, 4, 'reduce',
          [['Sign a written agreement and collect half the amount in advance', 'Treasurer', 0, 'doing']], 1, 4],
        ['Sound system fails', 'Equipment', 'Stage manager', 'Old amplifier, power surges', 'Inaugural and cultural events disrupted', 3, 3, 'reduce',
          [['Hire a backup microphone set', 'Stage manager', 4000, 'planned']], 2, 2],
        ['Crowd overflow at the gate', 'Safety', 'Discipline committee', 'Open entry and a popular band', 'Crush at the gate, injuries, police action', 2, 5, 'reduce',
          [['Entry passes and 30 trained volunteers', 'Discipline committee', 8000, 'planned'], ['Inform police and get permission', 'Principal', 0, 'done']], 1, 5],
        ['Food poisoning at stalls', 'Health', 'Food committee', 'Unlicensed stalls, hot weather', 'Students fall ill, college blamed', 2, 4, 'avoid',
          [['Allow only licensed caterers and check them on the morning', 'Food committee', 0, 'planned']], 1, 4],
        ['Chief guest cancels', 'Programme', 'Event convener', 'Busy schedule of the guest', 'Inauguration loses its draw', 3, 2, 'reduce',
          [['Confirm a backup guest', 'Event convener', 0, 'planned']], 3, 1],
        ['Low registrations', 'Finance', 'Publicity team', 'Clash with exams elsewhere', 'Fee income below costs', 3, 3, 'reduce',
          [['Early-bird fee and social media posts', 'Publicity team', 5000, 'doing']], 2, 3],
        ['Power cut during evening events', 'Infrastructure', 'Stage manager', 'Frequent supply cuts in the area', 'Lights and sound go off in front of the audience', 4, 3, 'reduce',
          [['Hire a generator for the evening', 'Stage manager', 12000, 'planned']], 4, 1]
      ]
    },
    {
      id: 'software', title: 'Software project', mark: '⌘', money: 1, period: 'the project',
      blurb: 'An app or website for a client: people, scope, security, launch and payment.',
      risks: [
        ['Key developer leaves', 'People', 'Project manager', 'Better offer elsewhere', 'Work stalls, knowledge lost', 3, 4, 'reduce',
          [['Code documentation and pair programming', 'Tech lead', 50000, 'doing']], 3, 3],
        ['Requirements change late', 'Scope', 'Project manager', 'Client sees the product and asks for more', 'Rework and delay', 4, 3, 'reduce',
          [['Signed scope document and a change request process', 'Project manager', 20000, 'done']], 3, 2],
        ['Underestimated effort', 'Schedule', 'Project manager', 'Optimistic estimates', 'Overtime cost and missed deadline', 4, 4, 'reduce',
          [['Add a 15% buffer and track progress weekly', 'Project manager', 100000, 'planned']], 3, 3],
        ['Data leak or security breach', 'Security', 'Tech lead', 'Weak access control, unpatched libraries', 'Client data exposed, penalty and lost trust', 2, 5, 'reduce',
          [['Security audit and penetration test before launch', 'Tech lead', 150000, 'planned']], 1, 5],
        ['Server down at launch', 'Operations', 'DevOps engineer', 'Traffic spike on launch day', 'Lost users and bad reviews', 3, 4, 'reduce',
          [['Load testing and automatic scaling', 'DevOps engineer', 60000, 'planned']], 2, 3],
        ['Third-party service raises its price', 'Supplier', 'Tech lead', 'Vendor changes pricing', 'Running cost goes up', 2, 3, 'reduce',
          [['Keep the service behind our own layer so it can be swapped', 'Tech lead', 80000, 'planned']], 2, 2],
        ['Client pays late', 'Finance', 'Founder', 'Client cash flow', 'Salaries delayed', 3, 3, 'transfer',
          [['Bill by milestone with an advance', 'Founder', 0, 'done']], 2, 3],
        ['App store rejects the app', 'Release', 'Tech lead', 'Policy change by the store', 'Release slips by a week', 2, 2, 'accept', [], 2, 2]
      ]
    },
    {
      id: 'business', title: 'Small business', mark: '₹', money: 1, period: 'the next 12 months',
      blurb: 'A shop, café or service: fire, suppliers, sales, theft, staff and compliance.',
      risks: [
        ['Fire in the premises', 'Property', 'Owner', 'Old wiring, cooking gas', 'Stock and fittings destroyed, shop closed', 1, 5, 'transfer',
          [['Fire extinguishers and wiring check', 'Owner', 15000, 'done'], ['Shop insurance policy', 'Owner', 20000, 'planned']], 1, 3],
        ['Main supplier fails to deliver', 'Supplier', 'Purchase manager', 'Supplier short of stock', 'Empty shelves, lost sales', 3, 3, 'reduce',
          [['Set up a second supplier', 'Purchase manager', 10000, 'doing']], 2, 2],
        ['Sales drop in the off season', 'Market', 'Owner', 'Rain and fewer visitors', 'Revenue below fixed costs', 4, 3, 'reduce',
          [['Online orders and festival offers', 'Owner', 40000, 'planned']], 4, 2],
        ['Theft and shoplifting', 'Security', 'Store manager', 'Busy counters, blind spots', 'Stock loss', 3, 2, 'reduce',
          [['CCTV cameras', 'Store manager', 45000, 'planned']], 2, 2],
        ['Staff shortage', 'People', 'Store manager', 'Staff leave at short notice', 'Slow service, overtime', 3, 3, 'reduce',
          [['Cross-train staff on every counter', 'Store manager', 15000, 'planned']], 3, 2],
        ['Tax or licence penalty', 'Compliance', 'Owner', 'Missed filing date', 'Fine and interest', 2, 3, 'reduce',
          [['Monthly accountant review', 'Owner', 24000, 'doing']], 1, 2],
        ['Equipment breakdown', 'Operations', 'Store manager', 'Freezer or billing machine fails', 'Spoilt stock, lost sales', 3, 3, 'reduce',
          [['Annual maintenance contract', 'Store manager', 18000, 'planned']], 2, 2],
        ['Rent increase', 'Finance', 'Owner', 'Lease renewal', 'Higher fixed cost', 3, 3, 'accept', [], 3, 3]
      ]
    },
    {
      id: 'lab', title: 'Lab safety', mark: '⚗', money: 0.5, period: 'the academic year',
      blurb: 'A teaching or research lab: chemicals, electricity, fire, lasers, gas and equipment.',
      risks: [
        ['Chemical spill', 'Chemical', 'Lab in charge', 'Bottles carried by hand, crowded benches', 'Burns, fumes, lab closed for cleaning', 3, 3, 'reduce',
          [['Spill kits and a training session', 'Lab in charge', 15000, 'planned']], 2, 2],
        ['Electric shock from equipment', 'Electrical', 'Lab assistant', 'Old sockets, damaged cords', 'Injury to a student', 2, 5, 'reduce',
          [['Fit earth leakage breakers and check earthing', 'Lab assistant', 20000, 'planned']], 1, 4],
        ['Fire from heating apparatus', 'Fire', 'Lab in charge', 'Burners left on, flammable solvents nearby', 'Injury and damage to the lab', 2, 5, 'reduce',
          [['Extinguishers and a fire drill each term', 'Lab in charge', 12000, 'doing']], 1, 4],
        ['Cuts from broken glassware', 'Physical', 'Lab assistant', 'Glassware handled in a hurry', 'Minor injuries', 4, 2, 'reduce',
          [['Gloves and broken-glass bins', 'Lab assistant', 3000, 'done']], 3, 1],
        ['Eye injury from a laser', 'Radiation', 'Faculty in charge', 'Beam reflected at eye level', 'Permanent eye damage', 2, 4, 'reduce',
          [['Laser goggles, beam blocks and a door warning light', 'Faculty in charge', 25000, 'planned']], 1, 3],
        ['Gas cylinder leak', 'Pressure', 'Lab assistant', 'Loose regulator, cylinder not chained', 'Fire or breathing hazard', 2, 4, 'reduce',
          [['Chain cylinders and fit a leak detector', 'Lab assistant', 18000, 'planned']], 1, 3],
        ['Instruments damaged by students', 'Equipment', 'Lab in charge', 'Students untrained on costly instruments', 'Repair cost and lost lab days', 4, 3, 'reduce',
          [['Induction session and an instrument logbook', 'Lab in charge', 2000, 'planned']], 3, 2]
      ]
    },
    {
      id: 'custom', title: 'Blank register', mark: '+', money: 1, period: 'the next 12 months',
      blurb: 'Start with an empty register and your own risks.',
      risks: []
    }
  ];
})(typeof self !== 'undefined' ? self : this);
