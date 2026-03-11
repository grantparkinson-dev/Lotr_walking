/**
 * Journey Route Data
 * Defines the path from Hobbiton to Mount Doom with waypoints
 *
 * Coordinates are in percentages (0-100) relative to the map image
 * These should be calibrated to match your specific map image
 */

const JourneyRoute = {
    // Total journey distance in miles (matches spreadsheet)
    totalMiles: 1800,

    // Steps per mile (average walking)
    stepsPerMile: 2000,

    // Total steps for the complete journey
    get totalSteps() {
        return this.totalMiles * this.stepsPerMile;
    },

    /**
     * Waypoints along the journey
     * Each waypoint has:
     * - name: Location name
     * - x, y: Percentage coordinates on the map (0-100)
     * - miles: Cumulative miles from start to this point
     * - description: Brief lore description
     */
    waypoints: [
    {
        name: 'Hobbiton',
        x: 35.26,
        y: 24.77,
        miles: 0,
        elevation: 300,
        description: 'The peaceful home of hobbits in the Shire, where the journey begins.'
    },
    {
        name: 'Bree',
        x: 42.41,
        y: 25.74,
        miles: 135,
        elevation: 400,
        description: 'A village of Men where hobbits first meet Strider at the Prancing Pony.'
    },
    {
        name: 'Weathertop',
        x: 45.40,
        y: 26.09,
        miles: 240,
        elevation: 1000,
        description: 'The ancient watchtower where Frodo was wounded by the Witch-king.'
    },
    {
        name: 'Rivendell',
        x: 51.20,
        y: 24.95,
        miles: 458,
        elevation: 1500,
        description: 'The Last Homely House, realm of Elrond where the Fellowship was formed.'
    },
    {
        name: 'Hollin Ridge',
        x: 52.23,
        y: 33.02,
        miles: 690,
        elevation: 2000,
        description: 'The ancient land of the Elves, now empty and silent beneath the mountains.'
    },
    {
        name: 'West Gate of Moria',
        x: 50.91,
        y: 35.75,
        miles: 798,
        elevation: 3500,
        description: 'The Doors of Durin, entrance to the ancient dwarf kingdom of Khazad-dum.'
    },
    {
        name: 'Exit of Moria',
        x: 52.89,
        y: 35.82,
        miles: 840,
        elevation: 3000,
        description: 'The eastern gate, where the Fellowship escaped after facing the Balrog.'
    },
    {
        name: 'Lothlórien',
        x: 54.91,
        y: 37.34,
        miles: 920,
        elevation: 800,
        description: 'The Golden Wood, realm of Galadriel and Celeborn.'
    },
    {
        name: 'Argonath',
        x: 58.18,
        y: 49.09,
        miles: 1309,
        elevation: 500,
        description: 'The Pillars of the Kings, great statues guarding the northern entrance to Gondor.'
    },
    {
        name: 'Dead Marshes',
        x: 63.49,
        y: 49.71,
        miles: 1433,
        elevation: 200,
        description: 'The haunted marshland lit by ghostly lights of the fallen.'
    },
    {
        name: 'Black Gate',
        x: 66.75,
        y: 52.24,
        miles: 1474,
        elevation: 600,
        description: 'The Morannon, the great gate of Mordor guarded by the towers of the Teeth.'
    },
    {
        name: 'Morgul Road',
        x: 65.80,
        y: 53.49,
        miles: 1576,
        elevation: 400,
        description: 'The road leading to Minas Morgul, the Tower of Black Sorcery.'
    },
    {
        name: 'Cirith Ungol',
        x: 66.78,
        y: 62.98,
        miles: 1634,
        elevation: 4000,
        description: 'The Pass of the Spider, guarded by the ancient terror Shelob.'
    },
    {
        name: 'Mount Doom',
        x: 70.58,
        y: 58.24,
        miles: 1800,
        elevation: 4500,
        description: 'Orodruin, the Mountain of Fire where the One Ring was forged and must be destroyed.'
    }
],

    // Additional landmarks for 3D decoration (not part of main journey)
    landmarks: [
    {
        name: 'Minas Tirith',
        x: 61.40,
        y: 60.69,
        type: 'city'
    },
    {
        name: 'Minas Morgul',
        x: 64.47,
        y: 62.09,
        type: 'city'
    },
    {
        name: 'Helm\'s Deep',
        x: 48.84,
        y: 51.74,
        type: 'city'
    },
    {
        name: 'Edoras',
        x: 51.89,
        y: 54.11,
        type: 'city'
    },
    {
        name: 'Fangorn Forest',
        x: 52.76,
        y: 44.00,
        type: 'forest'
    }
],

    // POI Lore - what happened to Frodo & Sam here
    poiLore: {
        'Hobbiton': 'Where Frodo inherited Bag End from Bilbo and began his journey with the One Ring. Sam joined as his loyal companion.',
        'Bree': 'At the Prancing Pony inn, the hobbits met Strider (Aragorn) who became their guide. Frodo accidentally put on the Ring here.',
        'Weathertop': 'The Witch-king stabbed Frodo with a Morgul blade. Sam bravely defended his wounded master with a burning brand.',
        'Rivendell': 'Frodo recovered from his wound and the Council of Elrond formed the Fellowship. Frodo volunteered to carry the Ring to Mordor.',
        'Hollin Ridge': 'The Fellowship rested here before attempting the Redhorn Pass. Crebain spies forced them toward Moria.',
        'West Gate of Moria': 'Gandalf spoke "Mellon" to open the doors. The Watcher in the Water attacked, and they fled into darkness.',
        'Exit of Moria': 'After Gandalf fell fighting the Balrog, the Fellowship emerged grief-stricken. Sam comforted a devastated Frodo.',
        'Lothlórien': 'Lady Galadriel showed Frodo visions in her mirror. She gave him the Phial of Galadriel - "a light in dark places."',
        'Argonath': 'The Fellowship passed between the towering statues of Isildur and Anárion. The end of their united journey approached.',
        'Dead Marshes': 'Gollum led Frodo and Sam through the haunted swamp. Frodo nearly fell to the ghostly lights of fallen warriors.',
        'Black Gate': 'Frodo and Sam saw the impossible strength of Mordor\'s entrance. Gollum convinced them to take the secret path.',
        'Morgul Road': 'They witnessed the Witch-king lead his army to war. The Ring pulled toward Minas Morgul, but Sam kept Frodo moving.',
        'Cirith Ungol': 'Gollum led them to Shelob\'s lair. Sam fought the giant spider and believed Frodo dead, taking the Ring briefly.',
        'Mount Doom': 'At the Crack of Doom, Frodo claimed the Ring. Gollum bit off his finger and fell into the fire, destroying the Ring forever.',
        'Minas Tirith': 'The White City of Gondor where Gandalf brought Pippin. Later the armies gathered here before the final battle.',
        'Minas Morgul': 'The Tower of Black Sorcery, once Minas Ithil. Home of the Nazgûl, its green glow filled Frodo with dread.',
        'Helm\'s Deep': 'The fortress where Rohan made their stand against Saruman\'s army of 10,000 Uruk-hai.',
        'Edoras': 'Golden hall of Meduseld where Gandalf freed King Théoden from Saruman\'s influence.',
        'Fangorn Forest': 'Ancient forest of the Ents. Merry and Pippin met Treebeard here, leading to the march on Isengard.',
        'Emyn Muil': 'The maze of sharp rocks where Frodo and Sam captured Gollum and made him swear to guide them.',
    },

    // Detailed POI information for info panels
    poiDetailedInfo: {
        'Hobbiton': {
            region: 'The Shire',
            funFact: 'Bag End was built into the Hill by Bungo Baggins for his wife Belladonna Took, and later inherited by Bilbo and then Frodo.'
        },
        'Bree': {
            region: 'Bree-land',
            funFact: 'Bree is one of the few places where Hobbits and Men live together. The Prancing Pony has been run by the Butterbur family for generations.'
        },
        'Weathertop': {
            region: 'Arnor (ruins)',
            funFact: 'Originally called Amon Sûl, it held the chief Palantír of the North Kingdom. The tower was destroyed in 1409 of the Third Age.'
        },
        'Rivendell': {
            region: 'Eastern Eriador',
            funFact: 'Founded by Elrond in 1697 of the Second Age, Rivendell remained hidden and protected for over 6,000 years.'
        },
        'Lothlórien': {
            region: 'East of the Misty Mountains',
            funFact: 'The mallorn trees of Lothlórien were a gift from the Elves of Tol Eressëa. They only grow in this forest in Middle-earth.'
        },
        'Minas Tirith': {
            region: 'Gondor',
            funFact: 'The White City has seven levels, each wall higher than the one below. The Tower of Ecthelion rises 300 feet above the citadel.'
        },
        'Mount Doom': {
            region: 'Mordor',
            funFact: 'Sauron chose this mountain specifically because its fires were hot enough to forge the One Ring - and the only fires that could unmake it.'
        },
        'Helm\'s Deep': {
            region: 'Rohan',
            funFact: 'Named after Helm Hammerhand, a King of Rohan who took refuge here during the Long Winter and became a figure of legend.'
        },
        'Edoras': {
            region: 'Rohan',
            funFact: 'Meduseld, the Golden Hall, is so named because its roof is thatched with gold. It can be seen glittering from miles away.'
        },
        'Black Gate': {
            region: 'Mordor',
            funFact: 'The Morannon was built by Sauron in the Second Age. Its iron gates are 60 feet high and guarded by the Towers of the Teeth.'
        },
        'Dead Marshes': {
            region: 'Between Emyn Muil and Mordor',
            funFact: 'The marshes expanded to cover the graves of those who fell in the Battle of Dagorlad at the end of the Second Age.'
        },
        'Cirith Ungol': {
            region: 'Ephel Dúath (Mountains of Shadow)',
            funFact: 'Shelob is the last child of Ungoliant, the primordial spider who helped Morgoth destroy the Two Trees of Valinor.'
        },
        'Fangorn Forest': {
            region: 'Beneath the southern Misty Mountains',
            funFact: 'Treebeard is the oldest living thing in Middle-earth, having walked the forests before even the Elves awoke.'
        },
        'Argonath': {
            region: 'Northern Gondor',
            funFact: 'The statues of Isildur and Anárion are carved from the cliffs themselves and stand over 400 feet tall.'
        },
        'Minas Morgul': {
            region: 'Mordor',
            funFact: 'Once called Minas Ithil (Tower of the Moon), it was captured by the Nazgûl in 2002 of the Third Age.'
        }
    },

    // Tolkien book quotes for each location
    poiQuotes: {
        'Hobbiton': '"In a hole in the ground there lived a hobbit." \u2014 The Hobbit',
        'Bree': '"The Road goes ever on and on, down from the door where it began." \u2014 The Fellowship of the Ring',
        'Weathertop': '"They are the Nazgûl... Neither living nor dead." \u2014 Aragorn',
        'Rivendell': '"His house was perfect, whether you liked food, or sleep, or work, or story-telling, or singing." \u2014 The Hobbit',
        'Hollin Ridge': '"There is a fell voice on the air." \u2014 Legolas',
        'West Gate of Moria': '"Speak, friend, and enter." \u2014 Inscription on the Doors of Durin',
        'Exit of Moria': '"You cannot pass!" \u2014 Gandalf to the Balrog',
        'Lothlórien': '"I have dwelt with her in the dying days of the Elves." \u2014 Celeborn',
        'Argonath': '"Long have I desired to look upon the likenesses of Isildur and Anárion." \u2014 Aragorn',
        'Dead Marshes': '"Don\'t follow the lights." \u2014 Gollum',
        'Black Gate': '"My master, Sauron the Great, bids thee welcome." \u2014 The Mouth of Sauron',
        'Morgul Road': '"Come not between the Nazgûl and his prey!" \u2014 The Witch-king',
        'Cirith Ungol': '"But no living man am I! You look upon a woman." \u2014 Éowyn',
        'Mount Doom': '"I am glad you are here with me. Here at the end of all things, Sam." \u2014 Frodo',
        'Minas Tirith': '"The city of the Men of Númenor...was still a tower of strength." \u2014 The Return of the King',
        'Minas Morgul': '"A long-tilted valley... in which the old city lay, fell and terrible." \u2014 The Two Towers',
        'Helm\'s Deep': '"Helm! Helm! Helm is arisen and comes back to war!" \u2014 The Two Towers',
        'Edoras': '"Where now the horse and the rider?" \u2014 The Lament for the Rohirrim',
        'Fangorn Forest': '"I am not going to tell you my name, not yet at any rate." \u2014 Treebeard',
    },

    // POI image paths (full images for info panels)
    poiImages: {
        'Hobbiton': 'assets/pois/Hobbiton.png',
        'Weathertop': 'assets/pois/weathertop.png',
        'Rivendell': 'assets/pois/rivendell.png',
        'Lothlórien': 'assets/pois/Lothlorien.png',
        'Argonath': 'assets/pois/argnoath.png',
        'Dead Marshes': 'assets/pois/deadmarshes.png',
        'Black Gate': 'assets/pois/blackgate.png',
        'Cirith Ungol': 'assets/pois/Cirith Ungol.png',
        'Mount Doom': 'assets/pois/mtdoom.png',
        'Minas Tirith': 'assets/pois/ministirith.png',
        'Minas Morgul': 'assets/pois/minasmorgul.png',
        'Helm\'s Deep': 'assets/pois/helms deep.png',
        'Edoras': 'assets/pois/edoras.png',
        'Fangorn Forest': 'assets/pois/fanghornforest.png',
    },

    // Achievement badges - unlockable milestones
    badges: [
        {
            id: 'left-the-shire',
            name: 'Left the Shire',
            description: 'You took the first steps on your journey. Every great adventure begins with a single step.',
            milesRequired: 1,
            icon: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="38" r="20" stroke="currentColor" stroke-width="2.5"/><path d="M22 38c0-6 4-12 10-12s10 6 10 12" fill="currentColor" opacity="0.3"/><path d="M22 38a10 10 0 0 1 20 0" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="34" r="3" fill="currentColor"/><rect x="30" y="26" width="4" height="6" rx="2" fill="currentColor"/></svg>`
        },
        {
            id: 'survived-weathertop',
            name: 'Survived Weathertop',
            description: 'You braved the ancient watchtower and survived the Nazgul. The wound may heal, but the memory lingers.',
            milesRequired: 240,
            icon: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 8L40 28H24L32 8Z" fill="currentColor" opacity="0.3"/><path d="M32 8L40 28H24L32 8Z" stroke="currentColor" stroke-width="2"/><path d="M20 56L32 20L44 56" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M24 46h16" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="14" r="3" fill="currentColor"/></svg>`
        },
        {
            id: 'fellowship-formed',
            name: 'Fellowship Formed',
            description: 'Nine walkers set out from Rivendell. The fate of Middle-earth rests on your feet.',
            milesRequired: 458,
            icon: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="20" r="4" fill="currentColor"/><circle cx="20" cy="24" r="3" fill="currentColor" opacity="0.7"/><circle cx="44" cy="24" r="3" fill="currentColor" opacity="0.7"/><circle cx="14" cy="30" r="2.5" fill="currentColor" opacity="0.5"/><circle cx="50" cy="30" r="2.5" fill="currentColor" opacity="0.5"/><circle cx="18" cy="38" r="2.5" fill="currentColor" opacity="0.5"/><circle cx="46" cy="38" r="2.5" fill="currentColor" opacity="0.5"/><circle cx="24" cy="44" r="2" fill="currentColor" opacity="0.4"/><circle cx="40" cy="44" r="2" fill="currentColor" opacity="0.4"/><path d="M32 28v24" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/></svg>`
        },
        {
            id: 'through-the-mines',
            name: 'Through the Mines',
            description: 'You passed through the darkness of Moria. You cannot always be torn in two.',
            milesRequired: 840,
            icon: `<svg viewBox="0 0 64 64" fill="none"><path d="M16 52L32 12L48 52" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M12 52L32 12L52 52" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M22 36h20" stroke="currentColor" stroke-width="2"/><path d="M18 44h28" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="24" r="4" stroke="currentColor" stroke-width="2"/></svg>`
        },
        {
            id: 'light-of-earendil',
            name: 'Light of Earendil',
            description: 'You reached the Golden Wood and received the light of the Evenstar. A light in dark places.',
            milesRequired: 920,
            icon: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 8v48M8 32h48M14 14l36 36M50 14L14 50" stroke="currentColor" stroke-width="1.5" opacity="0.4"/><circle cx="32" cy="32" r="8" fill="currentColor" opacity="0.3"/><circle cx="32" cy="32" r="5" fill="currentColor" opacity="0.5"/><circle cx="32" cy="32" r="2" fill="currentColor"/><circle cx="32" cy="32" r="12" stroke="currentColor" stroke-width="2"/></svg>`
        },
        {
            id: 'into-mordor',
            name: 'Into Mordor',
            description: 'One does not simply walk into Mordor... but you did. The Black Gate is behind you.',
            milesRequired: 1474,
            icon: `<svg viewBox="0 0 64 64" fill="none"><path d="M8 52V20a4 4 0 0 1 4-4h8V8h24v8h8a4 4 0 0 1 4 4v32" stroke="currentColor" stroke-width="2.5"/><path d="M24 52V32h16v20" stroke="currentColor" stroke-width="2"/><path d="M8 52h48" stroke="currentColor" stroke-width="2.5"/><circle cx="32" cy="40" r="2" fill="currentColor"/><path d="M20 16v-4h24v4" stroke="currentColor" stroke-width="1.5"/></svg>`
        },
        {
            id: 'ring-bearer',
            name: 'The Ring Bearer',
            description: 'You reached Mount Doom. The quest is fulfilled. You are a true Ring Bearer.',
            milesRequired: 1800,
            icon: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="18" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="32" r="12" stroke="currentColor" stroke-width="1.5" opacity="0.5"/><path d="M32 14a18 18 0 0 1 0 36" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/></svg>`
        }
    ],

    /**
     * Get the waypoint at or before a given mile marker
     * @param {number} miles - Current miles traveled
     * @returns {Object} The current waypoint
     */
    getCurrentWaypoint(miles) {
        for (let i = this.waypoints.length - 1; i >= 0; i--) {
            if (miles >= this.waypoints[i].miles) {
                return this.waypoints[i];
            }
        }
        return this.waypoints[0];
    },

    /**
     * Get the next waypoint after the current miles
     * @param {number} miles - Current miles traveled
     * @returns {Object|null} The next waypoint or null if at the end
     */
    getNextWaypoint(miles) {
        for (const waypoint of this.waypoints) {
            if (waypoint.miles > miles) {
                return waypoint;
            }
        }
        return null;
    },

    /**
     * Calculate percentage progress through the journey
     * @param {number} steps - Current step count
     * @returns {number} Progress as percentage (0-100)
     */
    getProgressPercent(steps) {
        const percent = (steps / this.totalSteps) * 100;
        return Math.min(100, Math.max(0, percent));
    },

    /**
     * Convert steps to miles
     * @param {number} steps - Step count
     * @returns {number} Miles walked
     */
    stepsToMiles(steps) {
        return steps / this.stepsPerMile;
    },

    /**
     * Get position on the path for a given progress percentage
     * Interpolates between waypoints
     * @param {number} percent - Progress percentage (0-100)
     * @returns {{x: number, y: number}} Position as percentages
     */
    getPositionAtPercent(percent) {
        const miles = (percent / 100) * this.totalMiles;

        // Find the two waypoints we're between
        let prevWaypoint = this.waypoints[0];
        let nextWaypoint = this.waypoints[1];

        for (let i = 0; i < this.waypoints.length - 1; i++) {
            if (miles >= this.waypoints[i].miles && miles < this.waypoints[i + 1].miles) {
                prevWaypoint = this.waypoints[i];
                nextWaypoint = this.waypoints[i + 1];
                break;
            }
        }

        // If past the last waypoint
        if (miles >= this.waypoints[this.waypoints.length - 1].miles) {
            return {
                x: this.waypoints[this.waypoints.length - 1].x,
                y: this.waypoints[this.waypoints.length - 1].y
            };
        }

        // Interpolate between waypoints
        const segmentLength = nextWaypoint.miles - prevWaypoint.miles;
        const segmentProgress = (miles - prevWaypoint.miles) / segmentLength;

        return {
            x: prevWaypoint.x + (nextWaypoint.x - prevWaypoint.x) * segmentProgress,
            y: prevWaypoint.y + (nextWaypoint.y - prevWaypoint.y) * segmentProgress
        };
    }
};
