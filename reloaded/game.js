var AreaData = function(){
	this.size=0;		// 0 = unused, 1+ = in use
	this.cpos=0;		// center cell
	this.arm=0;		// owning army
	this.dice=0;		// number of dice
	this.red=0;		// auto-battler: red dice (a base) on the area, kept beside its normal dice (not counted in dice). Can stack.
	this.seq=0;		// capture order (0 = held since the start); breaks ties between red triples
	
	// variables used to find the center
	this.left=0;
	this.right=0;
	this.top=0;
	this.bottom=0;
	this.cx=0;		// midpoint of left,right
	this.cy=0;		// midpoint of top,bottom
	this.len_min=0;

	// for the border outline
	this.line_cel = new Array(100);	// cells
	this.line_dir = new Array(100);	// directions (0-5)
	this.join = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];	// 32 adjacency flags
}


var PlayerData = function(){
	this.area_c=0;	// number of areas
	this.area_tc=0;	// largest group of connected areas
	this.dice_c=0;	// total dice
	this.dice_jun=0;	// rank by dice count
	this.stock=0;		// stocked dice
}

var JoinData = function(){
	this.dir = [0,0,0,0,0,0];
}

var HistoryData = function(){
	this.from=0;	// attacking area, or supplied area
	this.to=0;		// target area; 0 flags a supply step
	this.res=0;		// result: 0 = attack failed, 1 = captured
}

var Game = function(){
	var i,j;

	// Method: returns the index of the neighboring cell
	this.next_cel = function( opos, dir ){
		var ox = opos%this.XMAX;
		var oy = Math.floor(opos/this.XMAX);
		var f = oy%2;
		var ax=0;
		var ay=0;
		switch(dir){
			case 0: ax=f; ay=-1; break;	// upper right
			case 1: ax=1; break;	// right
			case 2: ax=f; ay=1;break;	// lower right
			case 3: ax=f-1; ay=1;break;	// lower left
			case 4: ax=-1; break;	// left
			case 5: ax=f-1; ay=-1; break;	// upper left
		}
		var x = ox+ax;
		var y = oy+ay;
		if( x<0 || y<0 || x>=this.XMAX || y>=this.YMAX ) return -1;
		return y*this.XMAX+x;
	}

	
	// Cell data
	this.XMAX=28;
	this.YMAX=32;
	this.cel_max = this.XMAX * this.YMAX;
	this.cel = new Array(this.cel_max);
	// Array of neighboring cells
	this.join = new Array(this.cel_max);
	for( i=0; i<this.cel_max; i++ ){
		this.join[i] = new JoinData();
		for( j=0; j<6; j++ ) this.join[i].dir[j] = this.next_cel(i,j);
	}
	// Area data
	this.AREA_MAX = 32;	// maximum number of areas
	this.adat = new Array();
	for( i=0; i<32; i++ ) this.adat[i] = new AreaData();
	// Used while generating the map
	this.num = new Array(this.cel_max);		// area serial numbers
	for( i=0; i<this.cel_max; i++ ) this.num[i] = i;
	this.rcel = new Array(this.cel_max);		// neighboring cells
	
	this.next_f = new Array(this.cel_max);	// surrounding cells used while growing areas
	this.alist = new Array(this.AREA_MAX);	// area list
	this.chk = new Array(this.AREA_MAX);		// for drawing area borders
	this.tc = new Array(this.AREA_MAX);		// used when counting connected areas
	// Game data
	this.pmax=7;		// number of players
	this.user=0;		// human player
	this.put_dice=3;	// average dice placed per area
	this.jun = [0,1,2,3,4,5,6,7];			// turn order
	this.ban = 0;			// turn index; the current player is player = jun[ban];
	this.area_from=0;	// attacking area
	this.area_to=0;		// target area
	this.defeat=0;		// 0 = attack failed, 1 = attack succeeded
	// Player data
	this.player = new Array(8);
	this.STOCK_MAX=64;	// maximum stocked dice
	// Computer AI
	this.list_from = new Array(this.AREA_MAX*this.AREA_MAX);
	this.list_to = new Array(this.AREA_MAX*this.AREA_MAX);
	// History
	this.his = new Array();
	this.his_c = 0;
	// Initial placement
	this.his_arm = new Array(this.AREA_MAX);
	this.his_dice = new Array(this.AREA_MAX);
	// Alliances
	this.alliances = {};  // {player_id: {target: player_id, turns_remaining: N, type: "non_aggression"}}

	// Alliance tracking
	this.current_round = 0;  // Current round number (increments when ban wraps to 0)
	this.diplomacy_used_round = {};  // {player_id: round_number} - tracks when diplomacy was used
	this.attack_history_current = {};  // {from_player: [to_player, ...]} - attacks this round
	this.attack_history_previous = {};  // Attacks from previous round
	this.previous_round_power = {};  // {player_id: dice_count} - power from last round
	this.alliance_betrayals = {};  // {player_id: count} - how many times player attacked former ally
	this.alliance_expiry_round = {};  // {"from_to": round_number} - when alliance expired
	this.significant_damage_current_round = {};  // {"from_to": boolean} - significant damage this round
	this.significant_damage_previous_round = {};  // {"from_to": boolean} - significant damage last round

	// Game mode. game.js stays free of DOM/GameConfig so it can run headless (scripts/sim.js).
	this.mode = "classic";          // "classic" | "autobattler"
	this.alliances_enabled = true;  // set from GameConfig.allowAlliances by main.js
	this.turn_phase = "placement";  // autobattler only: "placement" | "battle"
	this.pregame = false;           // autobattler only: initial dice placement in progress

	// Stalemate tracking
	this.STALL_N = 10;              // rounds without a capture that count as a stall
	this.last_capture_round = 0;
	this.PROGRESS_N = 20;           // rounds without an elimination that count as a stall
	this.AUTOBATTLER_MIN_PLAYERS = 3;
	// Auto-battler AI. It never holds back an attack it can win or tie: the attack loop runs
	// until nothing is left. Strategy lives in priorities (which attack first) and placement.
	this.CLUSTER_MIN = 3;            // enemy groups of this many connected areas are targets
	this.CLUSTER_BONUS = 2;          // attack priority for hitting one (base priority is 1)
	this.LEADER_BONUS = 2;           // attack priority for hitting a player with over 40% of all dice
	this.RED_BONUS = 100;            // attack priority per red die on the target: capturing a base destroys
	                                 // its red dice (each is +1 supply a turn), so it outranks every other bonus
	this.CAUTIOUS_BACK_SHARE = 0.5;  // share of a cautious player's dice placed behind the frontline	// no 2-player auto-battles
	// Auto-battler placement (attacks stay neutral; only where dice go changes).
	this.LEADER_SHARE = 0.4;         // a runaway leader holds over this share of all normal dice
	this.GANG_PLACE_BONUS = 600;     // placement score: own area next to the leader that still needs dice
	this.GANG_RED_BONUS = 300;       // ... plus this per red die on that leader area (go for its bases)
	this.GANG_EDGE = 2;              // stop reinforcing once attack dice exceed the leader area's by this
	this.BASE_DEFEND_BONUS = 400;    // placement score: own base that an enemy neighbour matches or beats
	this.BASE_DEFEND_RED = 200;      // ... plus this per red die on it
	this.last_elimination_round = 0;
	this.last_alive = 0;            // players alive at the last check
	this.sudden_death = false;      // autobattler: ties go to the attacker once a stall is detected
	this.sudden_death_round = -1;
	this.stall_episodes = 0;
	this.stall_log = [];            // [{round, kind, causes}] one entry per detected stall

	// Red dice (auto-battler). A red die sits on an area beside its normal dice: it is never
	// rolled, never moves, and adds one die to its owner's supply every turn (see add_supply).
	// A base that wins an attack keeps one normal die home per red die (see dice_kept_home). Red dice stack: more bases on one area make it stronger, but
	// capturing it destroys them all. Earned at the end of every turn, one per group of 3
	// mutually touching areas the player owns (re-evaluated each turn), see red_offers().
	this.capture_seq = 0;
	this.red_placed = 0;            // red dice placed this game (for reports)
	this.AB_SUPPLY = 2;             // auto-battler: base dice every player gets each turn (plus 1 per red die it owns)

	// Start the game (generate the map and set pmax, user, etc. first)
	this.start_game = function(){
		var i;
		// Shuffle the turn order
		for( i=0; i<8; i++ ) this.jun[i] = i;
		for( i=0; i<this.pmax; i++ ){
			var r = Math.floor(Math.random()*this.pmax);
			var tmp=this.jun[i]; this.jun[i]=this.jun[r]; this.jun[r]=tmp;
		}
		this.ban = 0;
		// Build player data
		for( i=0; i<8; i++ ) this.player[i] = new PlayerData();
		for( i=0; i<8; i++ ) this.set_area_tc(i);
		// History
		this.his_c = 0;
		for( i=0; i<this.AREA_MAX; i++ ){
			this.his_arm[i] = this.adat[i].arm;
			this.his_dice[i] = this.adat[i].dice;
		}

		// Auto-battler: every player gets an equal share of the dice left after the 2-per-area base
		if( this.mode === "autobattler" ) this.assign_pregame_pool();

		// Reset per-game state (alliances previously leaked between games: BUG-08)
		this.alliances = {};
		this.turn_phase = "placement";
		this.pregame = false;
		this.last_capture_round = 0;
		this.last_elimination_round = 0;
		this.last_alive = this.pmax;
		this.sudden_death = false;
		this.sudden_death_round = -1;
		this.stall_episodes = 0;
		this.stall_log = [];
		this.capture_seq = 0;
		this.red_placed = 0;
		this.count_players();

		// Initialize alliance tracking
		this.current_round = 0;
		this.diplomacy_used_round = {};
		this.attack_history_current = {};
		this.attack_history_previous = {};
		this.previous_round_power = {};
		this.alliance_betrayals = {};
		this.alliance_expiry_round = {};
		this.significant_damage_current_round = {};
		this.significant_damage_previous_round = {};

		// Initialize power tracking for all players
		for( i=0; i<8; i++ ) {
			this.previous_round_power[i] = this.player[i].dice_c;
		}
	}
	
	// Sizes of pn's connected groups of areas, ignoring area `skip` (0 = none).
	// Returns {sizes: [size per group], of: area -> index into sizes, -1 if not pn's}.
	this.area_groups = function( pn, skip ){
		var sizes = [], of = [], stack = [], i, j;
		for( i=0; i<this.AREA_MAX; i++ ) of[i] = -1;
		for( i=1; i<this.AREA_MAX; i++ ){
			if( i==skip || this.adat[i].size==0 || this.adat[i].arm!=pn || of[i]>=0 ) continue;
			var g = sizes.length, n = 0;
			of[i] = g; stack.push(i);
			while( stack.length ){
				var a = stack.pop(); n++;
				for( j=1; j<this.AREA_MAX; j++ ){
					if( j==skip || of[j]>=0 || this.adat[j].size==0 || this.adat[j].arm!=pn ) continue;
					if( this.adat[a].join[j]==0 ) continue;
					of[j] = g; stack.push(j);
				}
			}
			sizes.push(n);
		}
		return {sizes:sizes, of:of};
	}

	// How many areas capturing `an` would cut off from the rest of its owner's cluster, or -1 when
	// `an` is not in a cluster (a connected group of CLUSTER_MIN+ areas). A cut point splitting 7
	// areas into 3 + 3 cuts off 3 (6 left, largest piece 3); the end of a chain cuts off 0.
	this.cluster_cut = function( an ){
		var en = this.adat[an].arm;
		var before = this.area_groups(en, 0);
		var g = before.of[an], size = before.sizes[g];
		if( size < this.CLUSTER_MIN ) return -1;
		var after = this.area_groups(en, an);
		var piece = 0;
		for( var a=1; a<this.AREA_MAX; a++ ){
			if( a==an || before.of[a]!=g ) continue;
			if( after.sizes[after.of[a]] > piece ) piece = after.sizes[after.of[a]];
		}
		return size - 1 - piece;
	}

	// A player low on dice (under 15% of all dice, fewer than 8 areas). Off in sudden death.
	// Classic: attacks only with a 3-dice edge. Auto-battler: places dice behind the frontline.
	// Needs fresh dice_c / area_c (count_players).
	this.is_cautious = function( pn, sum ){
		if( this.sudden_death ) return false;	// turtling (+3 needed) can never fire at 8v8, which is what stalls
		return this.player[pn].dice_c/(sum||1) < 0.15 && this.player[pn].area_c < 8;
	}

	// The player clearly winning: over LEADER_SHARE of all normal dice, or -1.
	// Needs fresh dice_c (count_players); sum = total dice.
	this.runaway_leader = function( sum ){
		for( var i=0; i<8; i++ ){
			if( this.player[i].dice_c > sum*this.LEADER_SHARE ) return i;
		}
		return -1;
	}

	// largest group of connected areas
	this.set_area_tc = function( pn ){
		this.player[pn].area_tc = 0;
		var i,j;
		for( i=0; i<this.AREA_MAX; i++ ) this.chk[i] = i;
		while( 1 ){
			var f = 0;
			for( i=1; i<this.AREA_MAX; i++ ){
				if( this.adat[i].size == 0 ) continue;
				if( this.adat[i].arm != pn ) continue;
				for( j=1; j<this.AREA_MAX; j++ ){
					if( this.adat[j].size == 0 ) continue;
					if( this.adat[j].arm != pn ) continue;
					if( this.adat[i].join[j]==0 ) continue;
					if( this.chk[j] == this.chk[i] ) continue;
					if( this.chk[i] > this.chk[j] ) this.chk[i]=this.chk[j]; else this.chk[j]=this.chk[i];
					f = 1;
					break;
				}
				if( f ) break;
			}
			if( f==0 ) break;
		}
		for( i=0; i<this.AREA_MAX; i++ ) this.tc[i]=0;
		for( i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size == 0 ) continue;
			if( this.adat[i].arm != pn ) continue;
			this.tc[this.chk[i]]++;
		}
		var max = 0;
		for( i=0; i<this.AREA_MAX; i++ ){
			if( this.tc[i] > max ){
				max = this.tc[i];
			}
		}
		this.player[pn].area_tc = max;
	}
	
	/////////////////////////////////////////////////////////////////////
	// Returns the current player
	/////////////////////////////////////////////////////////////////////

	this.get_pn = function(){
		return this.jun[this.ban];
	}

	/////////////////////////////////////////////////////////////////////
	// Generate the map
	/////////////////////////////////////////////////////////////////////

	this.make_map = function(){
		var i,j,k,c,an;
		
		// Shuffle the serial numbers
		for( i=0; i<this.cel_max; i++ ){
			var r = Math.floor(Math.random()*this.cel_max);
			var tmp=this.num[i]; this.num[i]=this.num[r]; this.num[r]=tmp;
		}
		// Initialize cells
		for( i=0; i<this.cel_max; i++ ){
			this.cel[i] = 0;
			this.rcel[i] = 0;	// neighboring cells
		}
		var an = 1;	// area number
		this.rcel[Math.floor(Math.random()*this.cel_max)] = 1;	// first cell
		
		while( 1 ){
			// Pick the cell to start growing from
			var pos;
			var min = 9999;
			for( i=0; i<this.cel_max; i++ ){
				if( this.cel[i] > 0 ) continue;
				if( this.num[i] > min ) continue;
				if( this.rcel[i] == 0 ) continue;
				min = this.num[i];
				pos = i;
			}
			if( min == 9999 ) break;

			// Start growing
			var ret = this.percolate( pos, 8, an );
			if( ret == 0 ) break;
			an++;
			if( an >= this.AREA_MAX ) break;
		}
		// Fill single-cell gaps of sea
		for( i=0; i<this.cel_max; i++ ){
			if( this.cel[i] > 0 ) continue;
			var pos;
			var f = 0;
			var a = 0;
			for( k=0; k<6; k++ ){
				var pos = this.join[i].dir[k];
				if( pos<0 ) continue;
				if( this.cel[pos] == 0 ) f=1; else a=this.cel[pos];
			}
			if( f==0 ) this.cel[i] = a;
		}
		// Initialize area data
		for( i=0; i<this.AREA_MAX; i++ ) this.adat[i] = new AreaData();

		// Size
		for( i=0; i<this.cel_max; i++ ){
			an = this.cel[i];
			if( an>0 ) this.adat[an].size++;
		}
		// Remove areas of size 10 or less
		for( i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size <= 5 ) this.adat[i].size = 0;
		}
		for( i=0; i<this.cel_max; i++ ){
			an = this.cel[i];
			if( this.adat[an].size == 0 ) this.cel[i] = 0;
		}

		// Find the center of each area
		for( i=1; i<this.AREA_MAX; i++ ){
			this.adat[i].left = this.XMAX;
			this.adat[i].right = -1;
			this.adat[i].top = this.YMAX;
			this.adat[i].bottom = -1;
			this.adat[i].len_min = 9999;
		}
		c = 0;
		for( i=0; i<this.YMAX; i++ ){
			for( j=0; j<this.XMAX; j++ ){
				an = this.cel[c];
				if( an>0 ){
					if( j<this.adat[an].left ) this.adat[an].left = j;
					if( j>this.adat[an].right ) this.adat[an].right = j;
					if( i<this.adat[an].top ) this.adat[an].top = i;
					if( i>this.adat[an].bottom ) this.adat[an].bottom = i;
				}
				c++;
			}
		}
		for( i=1; i<this.AREA_MAX; i++ ){
			this.adat[i].cx = Math.floor(( this.adat[i].left + this.adat[i].right ) / 2);
			this.adat[i].cy = Math.floor(( this.adat[i].top + this.adat[i].bottom ) / 2);
		}
		c=0;
		var x,y,len;
		for( i=0; i<this.YMAX; i++ ){
			for( j=0; j<this.XMAX; j++ ){
				an = this.cel[c];
				if( an>0 ){
					// distance from the center (stay away from borders where possible)
					x = this.adat[an].cx-j; if( x<0 ) x = -x;
					y = this.adat[an].cy-i; if( y<0 ) y = -y;
					len = x+y;
					var f=0;
					for( k=0; k<6; k++ ){
						var pos = this.join[c].dir[k];
						if( pos>0 ){
							var an2 = this.cel[pos];
							if( an2 != an ){
								f=1;
								// build adjacency data at the same time
								this.adat[an].join[an2] = 1;
							}
						}
					}
					if( f ) len += 4;
					// the closest cell becomes the center
					if( len < this.adat[an].len_min ){
						this.adat[an].len_min = len;
						this.adat[an].cpos = i*this.XMAX+j;
					}
				}
				c++;
			}
		}

		// Assign each area to an army
		for( i=0; i<this.AREA_MAX; i++ ){
			this.adat[i].arm = -1;
			this.adat[i].red = 0;
			this.adat[i].seq = 0;
		}
		var arm=0;	// owning army
		var alist = new Array(this.AREA_MAX);	// area list
		while( 1 ){
			var c = 0;
			for( i=1; i<this.AREA_MAX; i++ ){
				if( this.adat[i].size == 0 ) continue;
				if( this.adat[i].arm >= 0 ) continue;
				alist[c] = i;
				c++;
			}
			if( c==0 ) break;
			var an = alist[Math.floor(Math.random()%c)];
			this.adat[an].arm = arm;
			arm++; if( arm>=this.pmax ) arm=0;
		}
		// Build area border data
		for( i=0; i<this.AREA_MAX; i++ ) this.chk[i] = 0;
		for( i=0; i<this.cel_max; i++ ){
			var area = this.cel[i];
			if( area==0 ) continue;
			if( this.chk[area]>0 ) continue;
			for( var k=0; k<6; k++ ){
				if( this.chk[area]>0 ) break;
				var n = this.join[i].dir[k];
				if( n>=0 ){
					if(this.cel[n]!=area){
						this.set_area_line(i,k);
						this.chk[area]=1;
					}
				}
			}
		}
		// Place dice
		var anum = 0;
		for( i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size > 0 ){
				anum++;
				this.adat[i].dice = 1;
			}
		}
		anum *= (this.put_dice-1);
		var p=0;	// player
		for( i=0; i<anum; i++ ){
			var list = new Array(this.AREA_MAX);
			var c = 0;
			for( j=1; j<this.AREA_MAX; j++ ){
				if( this.adat[j].size == 0 ) continue;
				if( this.adat[j].arm != p ) continue;
				if( this.adat[j].dice >= 8 ) continue;
				list[c] = j;
				c++;
			}
			if( c==0 ) break;
			var an = list[Math.floor(Math.random()*c)];
			this.adat[an].dice++;
			p++; if( p>=this.pmax ) p=0;
		}
		for( i=0; i<this.AREA_MAX; i++ ){
//			this.adat[i].dice = 8;//1 + Math.floor(Math.random()*8);
		}
		
	}
	/////////////////////////////////////////////////////////////////////
	// Grow an area outward from a cell
	this.percolate = function( pt, cmax, an ){
		if( cmax < 3 ) cmax = 3;

		var i,j,k;
		var opos = pt;	// starting cell

		//	adjacency flags
		for(i=0; i<this.cel_max; i++ ) this.next_f[i]=0; 

		var c = 0;			// cell count
		while( 1 ){
			this.cel[opos] = an;
			c++;
			// surrounding cells
			for( i=0; i<6; i++ ){
				var pos = this.join[opos].dir[i];
				if( pos<0 ) continue;
				this.next_f[pos] = 1;
			}
			// The surrounding cell with the lowest serial number becomes the next cell
			var min = 9999;
			for( i=0; i<this.cel_max; i++ ){
				if( this.next_f[i] == 0 ) continue;	// not adjacent
				if( this.cel[i] > 0 ) continue;	// already part of an area
				if( this.num[i] > min ) continue;	// not the lowest serial number
				min = this.num[i];
				opos = i;
			}
			if( min == 9999 ) break;
			if( c>=cmax ) break;	// reached the requested size
		}
		// Add the neighboring cells
		for( i=0; i<this.cel_max; i++ ){
			if( this.next_f[i] == 0 ) continue;
			if( this.cel[i] > 0 ) continue;		// already part of an area
			this.cel[i] = an;
			c++;
			// and mark their neighbors as candidates for the next area
			for( k=0; k<6; k++ ){
				var pos = this.join[i].dir[k];
				if( pos<0 ) continue;
				this.rcel[pos] = 1;
			}
		}
		return c;
	}
	/////////////////////////////////////////////////////////////////////
	// Build area border data
	this.set_area_line = function( old_cel, old_dir ){
		var c = old_cel;
		var d = old_dir;
		var area = this.cel[c];	// area number
		var cnt = 0;
		this.adat[area].line_cel[cnt] = c;
		this.adat[area].line_dir[cnt] = d;
		cnt++;
		for( var i=0; i<100; i++ ){
			d++; if( d>=6 ) d=0;	// next direction
			var n = this.join[c].dir[d];
			if( n>=0 ){
				if( this.cel[n] == area ){
					// If the neighbor is in the same area, move to it and turn back two directions
					c = n;
					d-=2; if( d<0 ) d+=6;
				}
			}
			this.adat[area].line_cel[cnt] = c;
			this.adat[area].line_dir[cnt] = d;
			cnt++;
			if( c==old_cel && d==old_dir ) break;
		}
	}
	
	/////////////////////////////////////////////////////////////////////
	// Computer AI
	this.com_thinking = function(){
		var i,j,k;
		// Count areas and total dice
		var sum = this.count_players();
		// Dice ranking
		for( i=0; i<8; i++ ) this.player[i].dice_jun = i;
		for( i=0; i<8-1; i++ ){
			for( j=i+1; j<8; j++ ){
				if( this.player[i].dice_c < this.player[j].dice_c ){
					var tmp = this.player[i].dice_jun;
					this.player[i].dice_jun = this.player[j].dice_jun;
					this.player[j].dice_jun = tmp;
				}
			}
		}
		// Find a runaway leader
		var top = this.runaway_leader(sum);

		// Check if current player is in losing position (endgame turtling logic)
		var pn = this.jun[this.ban];
		var is_losing = this.is_cautious(pn, sum);
		// Auto-battler: no attack the player could make is held back (see LEADER_BONUS etc.)
		var ab = this.mode === "autobattler";

		// List possible attacker/target pairs, then pick one at random
		var list_from = new Array(this.AREA_MAX*this.AREA_MAX);
		var list_to = new Array(this.AREA_MAX*this.AREA_MAX);
		var list_priority = new Array(this.AREA_MAX*this.AREA_MAX);  // Priority weighting
		var lc = 0;
		var cluster_cut = [];	// auto-battler: per target area, computed once per call

		// First pass: Direct adjacent attacks
		for( i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size == 0 ) continue;
			if( this.adat[i].arm != pn ) continue;
			if( !this.can_attack(i) ) continue;
			var atk = this.attack_dice(i);
			for( j=1; j<this.AREA_MAX; j++ ){
				if( this.adat[j].size == 0 ) continue;
				if( this.adat[j].arm == pn ) continue;
				if( this.adat[i].join[j]==0 ) continue;

				// Alliance check: Skip if target is allied with current player
				var target_owner = this.adat[j].arm;
				if( this.are_allied(pn, target_owner) ) continue;
				if( this.adat[j].dice > atk ) continue;	// enemy has more dice

				if( top>=0 && !ab ){	// if there is a runaway leader, skip attacks between two non-leaders
					if( this.adat[i].arm!=top && this.adat[j].arm!=top ) continue;
				}

				// Endgame turtling: If losing, only attack with overwhelming advantage (3+ dice advantage)
				if( is_losing && !ab && atk < this.adat[j].dice + 3 ) continue;

				// When the enemy has the same number of dice
				if( this.adat[j].dice == atk ){
					var en = this.adat[j].arm;
					var f=0;
					if( this.player[pn].dice_jun == 0 ) f=1;		// attack if I am in first place
					if( this.player[en].dice_jun == 0 ) f=1;		// attack if the enemy is in first place
					if( Math.random()*10>1 ) f=1;
					if( this.sudden_death ) f=1;	// ties win for the attacker in sudden death
					if( ab ) f=1;
					if( f==0 ) continue;
				}

				var priority = 1;  // Base priority

				if( ab ){
					// Destroy enemy bases first; more red dice on the target ranks higher
					priority += this.RED_BONUS * this.adat[j].red;
					// Break up enemy clusters: more priority the more areas the capture cuts off
					if( cluster_cut[j] === undefined ) cluster_cut[j] = this.cluster_cut(j);
					if( cluster_cut[j] >= 0 ) priority += this.CLUSTER_BONUS + cluster_cut[j];
					// Gang up on a runaway leader (classic forbids other attacks instead)
					if( top>=0 && target_owner==top && pn!=top ) priority += this.LEADER_BONUS;
				}

				// Alliance boost: Prioritize attacking dominant player if coordinated alliance
				var dominant_player = this.get_dominant_player();
				if( this.alliances[pn] && this.alliances[pn].type === "coordinated" && target_owner === dominant_player ) {
					priority += 2;  // Higher priority for coordinated attacks
				}

				list_from[lc] = i;
				list_to[lc] = j;
				list_priority[lc] = priority;
				lc++;
			}
		}

		// Second pass: Look 2 hops away for high-value targets (only if not in turtle mode)
		if( !is_losing ) {
			for( i=1; i<this.AREA_MAX; i++ ){
				if( this.adat[i].size == 0 ) continue;
				if( this.adat[i].arm != pn ) continue;
				if( !this.can_attack(i) ) continue;
				var atk2 = this.attack_dice(i);

				// Look through intermediate territories (1 hop away)
				for( j=1; j<this.AREA_MAX; j++ ){
					if( this.adat[j].size == 0 ) continue;
					if( this.adat[j].arm == pn ) continue;
					if( this.adat[i].join[j]==0 ) continue;
					if( this.adat[j].dice > atk2 ) continue;  // Must be able to take intermediate

					var intermediate_owner = this.adat[j].arm;
					if( this.are_allied(pn, intermediate_owner) ) continue;

					// Look at targets 2 hops away (adjacent to intermediate)
					for( k=1; k<this.AREA_MAX; k++ ){
						if( this.adat[k].size == 0 ) continue;
						if( this.adat[k].arm == pn ) continue;
						if( this.adat[k].arm == intermediate_owner ) continue;  // Not same as intermediate
						if( this.adat[j].join[k]==0 ) continue;  // Must be adjacent to intermediate

						var final_owner = this.adat[k].arm;
						if( this.are_allied(pn, final_owner) ) continue;

						// High-value target criteria:
						// 1. Many dice (5+) = valuable territory
						// 2. Belongs to current leader
						var is_high_value = this.adat[k].dice >= 5 || final_owner === top;

						if( !is_high_value ) continue;

						// Only add if we can realistically take the intermediate
						if( atk2 - this.adat[j].dice >= 2 ) {
							list_from[lc] = i;
							list_to[lc] = j;
							list_priority[lc] = 2;  // Medium priority (strategic target)
							lc++;
						}
					}
				}
			}
		}

		if( lc == 0 ) return 0;

		// Auto-battler: highest priority first, random among equals (a weighted draw barely
		// changes which clusters get split, since every possible attack is made anyway)
		if( ab ){
			var best_p = -1, best_n = 0, ties = 0;
			for( i=0; i<lc; i++ ){
				if( list_priority[i] > best_p ){ best_p = list_priority[i]; best_n = i; ties = 1; }
				else if( list_priority[i] == best_p && Math.random()*(++ties) < 1 ) best_n = i;
			}
			this.area_from = list_from[best_n];
			this.area_to = list_to[best_n];
			return;
		}

		// Weighted random selection based on priority
		var total_weight = 0;
		for( i=0; i<lc; i++ ) {
			total_weight += list_priority[i];
		}

		var rand = Math.random() * total_weight;
		var accumulated = 0;
		var n = 0;
		for( i=0; i<lc; i++ ) {
			accumulated += list_priority[i];
			if( rand <= accumulated ) {
				n = i;
				break;
			}
		}

		this.area_from = list_from[n];
		this.area_to = list_to[n];
	}
	
	/////////////////////////////////////////////////////////////////////
	// Append to history
	this.set_his = function( from, to, res ){
		this.his[this.his_c] = new HistoryData();
		this.his[this.his_c].from = from;
		this.his[this.his_c].to = to;
		this.his[this.his_c].res = res;
		this.his_c++;
	}

	/////////////////////////////////////////////////////////////////////
	// Shared turn rules (used by main.js and the headless scripts/sim.js)

	// Recompute area_c / dice_c for every player. Returns the total dice on the board.
	this.count_players = function(){
		var i, sum = 0;
		for( i=0; i<8; i++ ){
			this.player[i].area_c = 0;
			this.player[i].dice_c = 0;
		}
		for( i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size == 0 ) continue;
			var arm = this.adat[i].arm;
			this.player[arm].area_c++;
			this.player[arm].dice_c += this.adat[i].dice;
			sum += this.adat[i].dice;
		}
		return sum;
	}

	// Sum of n six-sided dice
	this.roll_sum = function( n ){
		var s = 0;
		for( var i=0; i<n; i++ ) s += 1 + Math.floor(Math.random()*6);
		return s;
	}

	// Dice an area rolls when it attacks: all its normal dice (red dice never attack).
	this.attack_dice = function( an ){
		return this.adat[an].dice;
	}

	// Normal dice that stay behind after a winning attack: one per red die (a base keeps its guard),
	// at least 1, and always at least one die moves in. A failed attack leaves 1 (see apply_battle).
	this.dice_kept_home = function( an ){
		return Math.max(1, Math.min(this.adat[an].red, this.adat[an].dice-1));
	}

	// An area can attack when it has more than one normal die (all of them are rolled).
	this.can_attack = function( an ){
		return this.adat[an].dice > 1;
	}

	this.attacker_wins = function( attack_sum, defend_sum ){
		return this.sudden_death ? attack_sum >= defend_sum : attack_sum > defend_sum;
	}

	// Resolve a battle on the board: transfer on capture, record alliance data and history.
	this.apply_battle = function( from, to, won ){
		var arm0 = this.adat[from].arm;
		var arm1 = this.adat[to].arm;
		var defender_dice_before = this.adat[to].dice;
		var keep = this.dice_kept_home(from);
		if( won ){
			// Every normal die moves in except the ones that stay home (see dice_kept_home).
			this.adat[to].dice = Math.min(this.adat[from].dice-keep, 8);
			this.adat[from].dice = keep;
			this.adat[to].arm = arm0;
			this.adat[to].red = 0;	// a captured base is destroyed
			this.adat[to].seq = ++this.capture_seq;
			this.set_area_tc(arm0);
			this.set_area_tc(arm1);
			this.last_capture_round = this.current_round;
		}else{
			this.adat[from].dice = 1;	// a failed attack leaves 1 die, even on a base: bases can be broken through
		}
		if( this.alliances_enabled ){
			this.record_attack(arm0, arm1, won ? defender_dice_before : 0);
		}
		this.set_his(from, to, won ? 1 : 0);
	}

	// Dice pn gets each turn: classic = its largest connected group (area_tc, kept current by
	// set_area_tc), auto-battler = AB_SUPPLY plus one per red die. Shown on the player legend.
	this.supply_income = function( pn ){
		return this.mode === "autobattler" ? this.AB_SUPPLY + this.red_count(pn) : this.player[pn].area_tc;
	}

	// Add this turn's supply to the player's stock: classic gets its largest connected group,
	// the auto-battler AB_SUPPLY plus one die per red die the player owns. Territory does not count.
	this.add_supply = function( pn ){
		this.set_area_tc(pn);
		this.player[pn].stock += this.supply_income(pn);
		if( this.player[pn].stock > this.STOCK_MAX ) this.player[pn].stock = this.STOCK_MAX;
	}

	// Owned areas that can still take a die
	this.placeable_areas = function( pn ){
		var list = [];
		for( var i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size == 0 ) continue;
			if( this.adat[i].arm != pn ) continue;
			if( this.adat[i].dice >= 8 ) continue;
			list.push(i);
		}
		return list;
	}

	this.can_place = function( pn ){
		return this.player[pn].stock > 0 && this.placeable_areas(pn).length > 0;
	}

	// Put one die from stock on an area and write it to history. No checks: callers validate.
	this.place_die = function( an ){
		var pn = this.adat[an].arm;
		this.player[pn].stock--;
		this.adat[an].dice++;
		this.set_his(an, 0, 0);
	}

	// Classic supply: one die on a random owned area. Returns the area, or -1 when done.
	this.supply_one_random = function( pn ){
		if( !this.can_place(pn) ) return -1;
		var list = this.placeable_areas(pn);
		var an = list[Math.floor(Math.random()*list.length)];
		this.place_die(an);
		return an;
	}

	/////////////////////////////////////////////////////////////////////
	// Red dice

	// Red dice pn owns, over all its areas (each adds one die to pn's supply).
	this.red_count = function( pn ){
		var n = 0;
		for( var i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size && this.adat[i].arm == pn ) n += this.adat[i].red;
		}
		return n;
	}

	// Hops from each area to the nearest area pn cannot rely on (an enemy, or an ally when
	// alliances are on: they can end). 1 = on the frontline. 99 = no enemy reachable.
	this.enemy_distance = function( pn ){
		var dist = [], queue = [], i, j;
		for( i=0; i<this.AREA_MAX; i++ ){
			dist[i] = 99;
			if( i>0 && this.adat[i].size > 0 && this.adat[i].arm != pn ){ dist[i] = 0; queue.push(i); }
		}
		for( var q=0; q<queue.length; q++ ){
			var a = queue[q];
			for( j=1; j<this.AREA_MAX; j++ ){
				if( this.adat[j].size == 0 || !this.adat[a].join[j] || dist[j] <= dist[a]+1 ) continue;
				dist[j] = dist[a]+1;
				queue.push(j);
			}
		}
		return dist;
	}

	// Triples among pn's areas where each area touches the other two, bases included. Sorted safest
	// first (furthest from the frontline in total, then by the most exposed of the three),
	// so bases tend to land behind the lines. Returns [[a,b,c], ...].
	this.red_triples = function( pn ){
		var adat = this.adat, i, j, k;
		var group = [];
		for( i=1; i<this.AREA_MAX; i++ ){
			if( adat[i].size == 0 || adat[i].arm != pn ) continue;
			group.push(i);
		}
		if( group.length < 3 ) return [];
		var dist = this.enemy_distance(pn);
		var adj = function(a, b){ return adat[a].join[b] ? 1 : 0; };
		var triples = [];
		for( i=0; i<group.length; i++ ) for( j=i+1; j<group.length; j++ ) for( k=j+1; k<group.length; k++ ){
			var a = group[i], b = group[j], c = group[k];
			if( !adj(a,b) || !adj(b,c) || !adj(a,c) ) continue;	// each of the 3 must touch the other 2
			var t = [a, b, c];
			t.sum = dist[a] + dist[b] + dist[c];
			t.min = Math.min(dist[a], dist[b], dist[c]);
			t.seq = adat[a].seq + adat[b].seq + adat[c].seq;
			triples.push(t);
		}
		triples.sort(function(x, y){ return (y.sum - x.sum) || (y.min - x.min) || (y.seq - x.seq); });
		return triples.map(function(t){ return [t[0], t[1], t[2]]; });
	}

	// End of turn: the triples pn may put a new red die on, one red die per triple. The triples
	// are disjoint groups of 3 mutually touching areas among all of pn's areas, as many as can be
	// packed this turn: floor(areas/3) whenever the map allows it (areas that do not form such
	// groups make fewer possible). Nothing carries over: every turn is evaluated afresh. Safest first. Returns [] when none.
	this.red_offers = function( pn ){
		if( this.mode !== "autobattler" ) return [];
		var triples = this.red_triples(pn);	// safest first
		if( !triples.length ) return [];
		var areas = [], idx = {}, k, m;
		for( k=0; k<triples.length; k++ ) for( m=0; m<3; m++ ){
			if( idx[triples[k][m]] === undefined ){ idx[triples[k][m]] = areas.length; areas.push(triples[k][m]); }
		}
		var n = areas.length;
		var by_area = [];	// triples containing each area, safest first
		for( k=0; k<n; k++ ) by_area.push([]);
		for( k=0; k<triples.length; k++ ) for( m=0; m<3; m++ ) by_area[idx[triples[k][m]]].push(k);

		// Exact search: at the first free area, use it in a triple or leave it out. `skips` bounds
		// how many areas may be left out, so the first full search that succeeds is a maximum.
		var used = [], chosen = [], nodes = 0, NODE_CAP = 200000;
		var search = function( start, skips, need ){
			if( need == 0 ) return true;
			if( ++nodes > NODE_CAP ) return false;
			var a = start;
			while( a < n && used[a] ) a++;
			if( a >= n ) return false;
			var list = by_area[a];
			for( var t=0; t<list.length; t++ ){
				var tr = triples[list[t]];
				var b = idx[tr[0]], c = idx[tr[1]], d = idx[tr[2]];
				if( used[b] || used[c] || used[d] ) continue;
				used[b] = used[c] = used[d] = true;
				chosen.push(tr);
				if( search(a+1, skips, need-1) ) return true;
				chosen.pop();
				used[b] = used[c] = used[d] = false;
			}
			if( skips > 0 ){
				used[a] = true;
				if( search(a+1, skips-1, need) ){ used[a] = false; return true; }
				used[a] = false;
			}
			return false;
		};
		// Areas that are in no triple can never be used, so n (areas in some triple) bounds the target.
		for( var want = Math.floor(n/3); want > 0; want-- ){
			used = []; chosen = []; nodes = 0;
			if( search(0, n - 3*want, want) ){
				var order = triples.map(function(t){ return t; });
				chosen.sort(function(x, y){ return order.indexOf(x) - order.indexOf(y); });
				return chosen.map(function(t){ return [t[0], t[1], t[2]]; });
			}
		}
		return [triples[0]];	// search budget ran out: at least the safest triple
	}

	// A new red die joins the area beside its normal dice (dice is unchanged). It stacks on any
	// red dice already there; an area of 8 red dice cannot take another.
	this.can_take_red = function( an ){
		return this.adat[an].red < 8;
	}
	this.place_red = function( an ){
		if( !this.can_take_red(an) ) return;
		this.adat[an].red++;
		this.red_placed++;
		this.set_his(an, -1, 0);
	}

	// AI choice within an offered triple: the area furthest from the frontline (a captured
	// base is lost, with every red die on it), then the best defended. Stacks when that is safest.
	this.choose_red_area = function( pn, areas ){
		var dist = this.enemy_distance(pn);
		var best = areas[0], best_score = -1;
		for( var k=0; k<areas.length; k++ ){
			var an = areas[k];
			if( !this.can_take_red(an) ) continue;
			var score = dist[an]*100 + this.adat[an].dice*10 + Math.random();
			if( score > best_score ){ best_score = score; best = an; }
		}
		return best;
	}

	// Smart placement: pick the best area for one die (does not change the board).
	// Order: border areas in the largest connected group first, then the most threatened
	// (biggest enemy neighbour minus own dice), then ones where +1 die opens an attack.
	// Cautious auto-battler placement: an area one step behind the frontline (no enemy next to
	// it, but next to one of pn's frontline areas), in pn's largest group first, then fewest
	// dice. -1 when there is none. `list` = placeable_areas(pn); chk[] from set_area_tc(pn).
	this.back_area = function( pn, list, main_group ){
		var best = -1, best_score = -1;
		for( var k=0; k<list.length; k++ ){
			var an = list[k];
			if( this.borders_enemy(pn, an) ) continue;
			var behind = false;
			for( var j=1; j<this.AREA_MAX && !behind; j++ ){
				if( this.adat[j].size==0 || this.adat[an].join[j]==0 || this.adat[j].arm!=pn ) continue;
				if( this.borders_enemy(pn, j) ) behind = true;
			}
			if( !behind ) continue;
			var score = Math.random() + (8 - this.adat[an].dice)*10 + (this.chk[an]==main_group ? 1000 : 0);
			if( score > best_score ){ best_score = score; best = an; }
		}
		return best;
	}

	// True when area an (owned by pn) touches a non-allied enemy area
	this.borders_enemy = function( pn, an ){
		for( var j=1; j<this.AREA_MAX; j++ ){
			if( this.adat[j].size==0 || this.adat[an].join[j]==0 ) continue;
			var o = this.adat[j].arm;
			if( o!=pn && !this.are_allied(pn, o) ) return true;
		}
		return false;
	}

	this.choose_smart_area = function( pn ){
		var list = this.placeable_areas(pn);
		if( list.length == 0 ) return -1;

		// Group labels: set_area_tc leaves chk[area] = group id, tc[group id] = size
		this.set_area_tc(pn);
		var main_group = -1, best_size = -1;
		for( var g=0; g<this.AREA_MAX; g++ ){
			if( this.tc[g] > best_size ){ best_size = this.tc[g]; main_group = g; }
		}

		var ab = this.mode === "autobattler";
		var leader = -1;
		if( ab ){
			var sum = this.count_players();
			if( Math.random() < this.CAUTIOUS_BACK_SHARE && this.is_cautious(pn, sum) ){
				var back = this.back_area(pn, list, main_group);
				if( back >= 0 ) return back;
			}
			leader = this.runaway_leader(sum);
			if( leader == pn || this.are_allied(pn, leader) ) leader = -1;	// nobody to gang up on
		}

		var best = -1, best_score = -1;
		var any_border = false;
		var cut = [];	// auto-battler: per enemy area, areas its capture cuts off from its cluster
		for( var k=0; k<list.length; k++ ){
			var an = list[k];
			var own = this.adat[an].dice;
			var max_enemy = -1, min_enemy = 99, best_cut = -1;
			var gang = -1;	// auto-battler: best gang-up pull from a leader area next door
			for( var j=1; j<this.AREA_MAX; j++ ){
				if( this.adat[j].size == 0 ) continue;
				if( this.adat[an].join[j] == 0 ) continue;
				var owner = this.adat[j].arm;
				if( owner == pn ) continue;
				if( this.are_allied(pn, owner) ) continue;
				if( this.adat[j].dice > max_enemy ) max_enemy = this.adat[j].dice;
				if( this.adat[j].dice < min_enemy ) min_enemy = this.adat[j].dice;
				if( ab && this.attack_dice(an)+1 >= this.adat[j].dice ){	// with this die, an attack on j is possible
					if( cut[j] === undefined ) cut[j] = this.cluster_cut(j);
					if( cut[j] > best_cut ) best_cut = cut[j];
				}
				// Gang up on the leader: reinforce until this area clearly outguns its neighbour
				if( owner == leader && this.attack_dice(an) <= this.adat[j].dice + this.GANG_EDGE ){
					var pull = this.GANG_PLACE_BONUS + this.GANG_RED_BONUS*this.adat[j].red;
					if( pull > gang ) gang = pull;
				}
			}
			if( max_enemy < 0 ) continue;	// interior or only allies next door
			any_border = true;

			var score = Math.random();	// random tie-break
			if( this.chk[an] == main_group ) score += 1000;
			var threat = max_enemy - own;
			if( threat >= 0 ) score += 100 + threat*10;
			if( own <= min_enemy && own+1 > min_enemy ) score += 50;
			if( best_cut >= 0 ) score += 20 + best_cut*30;	// set up an attack on an enemy cluster
			if( gang >= 0 ) score += gang;
			// Defend own bases: an enemy neighbour matches or beats this base's dice
			if( ab && this.adat[an].red > 0 && threat >= 0 ) score += this.BASE_DEFEND_BONUS + this.BASE_DEFEND_RED*this.adat[an].red;
			if( score > best_score ){ best_score = score; best = an; }
		}
		if( !any_border ) best = list[Math.floor(Math.random()*list.length)];
		return best;
	}

	// Smart placement of one die. Returns the area, or -1 when done.
	this.place_one_smart = function( pn ){
		if( this.player[pn].stock <= 0 ) return -1;
		var an = this.choose_smart_area(pn);
		if( an < 0 ) return -1;
		this.place_die(an);
		return an;
	}

	// Auto-battler board: every area starts with 2 dice (call after make_map)
	this.setup_autobattler_board = function(){
		for( var i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size > 0 ) this.adat[i].dice = 2;
		}
	}

	// Equal share of areas*(put_dice-2) per player. The remainder goes to the players
	// latest in turn order, to offset first-mover advantage. In a 3-player game the first player
	// also gets one die less (with 4+ players that tipped the balance against them in simulation).
	this.assign_pregame_pool = function(){
		var areas = 0;
		for( var i=1; i<this.AREA_MAX; i++ ) if( this.adat[i].size > 0 ) areas++;
		var total = areas * (this.put_dice - 2);
		var share = Math.floor(total / this.pmax);
		var rem = total % this.pmax;
		for( var k=0; k<this.pmax; k++ ){
			this.player[this.jun[k]].stock = share + ( k >= this.pmax-rem ? 1 : 0 );
		}
		if( this.pmax == 3 && this.player[this.jun[0]].stock > 0 ) this.player[this.jun[0]].stock--;
	}

	this.alive_count = function(){
		var c = 0;
		for( var i=0; i<this.pmax; i++ ) if( this.player[i].area_tc > 0 ) c++;
		return c;
	}

	this.sole_survivor = function(){
		if( this.alive_count() != 1 ) return -1;
		for( var i=0; i<this.pmax; i++ ) if( this.player[i].area_tc > 0 ) return i;
		return -1;
	}

	// Move to the next living player. On wrap-around the round always advances
	// (it used to advance only with alliances ON), alliances tick down, and stalls are checked.
	// Returns {wrapped, expired, stall}.
	this.advance_turn = function(){
		var old_ban = this.ban;
		for( var i=0; i<this.pmax; i++ ){
			this.ban++;
			if( this.ban >= this.pmax ) this.ban = 0;
			if( this.player[this.jun[this.ban]].area_tc ) break;
		}
		this.turn_phase = "placement";
		var res = {wrapped:false, expired:[], stall:false};
		if( this.ban < old_ban ){
			res.wrapped = true;
			this.count_players();
			this.increment_round();
			if( this.alliances_enabled ) res.expired = this.update_alliances();
			res.stall = this.check_stall();
		}
		return res;
	}

	// A stall is STALL_N rounds with no capture ("no_capture"), or PROGRESS_N rounds with no
	// elimination ("no_progress": e.g. two players trading captures forever). Each one is
	// logged with its likely causes.
	// In auto-battler mode the first stall switches on sudden death. Returns true when a stall is detected.
	this.check_stall = function(){
		var alive = this.alive_count();
		if( alive < this.last_alive ){
			this.last_alive = alive;
			this.last_elimination_round = this.current_round;
		}
		var kind = null;
		if( this.current_round - this.last_capture_round >= this.STALL_N ) kind = "no_capture";
		else if( this.current_round - this.last_elimination_round >= this.PROGRESS_N ) kind = "no_progress";
		if( kind === null ) return false;
		this.stall_episodes++;
		this.stall_log.push({round:this.current_round, kind:kind, causes:this.diagnose_stall()});
		// Start fresh windows
		this.last_capture_round = this.current_round;
		this.last_elimination_round = this.current_round;
		if( this.mode === "autobattler" && !this.sudden_death ){
			this.sudden_death = true;
			this.sudden_death_round = this.current_round;
		}
		return true;
	}

	// Find out why nobody is attacking. Counts border pairs (attacker with 2+ dice next to a non-owned area).
	this.diagnose_stall = function(){
		var sum = this.count_players();
		var top = -1;
		for( var p=0; p<8; p++ ) if( this.player[p].dice_c > sum*2/5 ) top = p;
		var c = {pairs:0, all_borders_8:true, top_rule_blocked:0, turtle_blocked:0,
		         alliance_blocked:0, outgunned:0, stock_capped:0, top_player:top};
		for( var i=1; i<this.AREA_MAX; i++ ){
			if( this.adat[i].size == 0 ) continue;
			var pn = this.adat[i].arm;
			for( var j=1; j<this.AREA_MAX; j++ ){
				if( this.adat[j].size == 0 ) continue;
				if( this.adat[i].join[j] == 0 ) continue;
				var en = this.adat[j].arm;
				if( en == pn ) continue;
				if( this.adat[i].dice < 8 || this.adat[j].dice < 8 ) c.all_borders_8 = false;
				if( !this.can_attack(i) ) continue;
				c.pairs++;
				if( this.are_allied(pn, en) ){ c.alliance_blocked++; continue; }
				if( top >= 0 && pn != top && en != top && this.mode !== "autobattler" ){ c.top_rule_blocked++; continue; }
				if( this.adat[j].dice > this.attack_dice(i) ){ c.outgunned++; continue; }
				if( this.mode !== "autobattler" && this.is_cautious(pn, sum) && this.attack_dice(i) < this.adat[j].dice + 3 ) c.turtle_blocked++;
			}
		}
		for( var q=0; q<this.pmax; q++ ){
			if( this.player[q].area_tc > 0 && this.player[q].stock >= this.STOCK_MAX ) c.stock_capped++;
		}
		return c;
	}

	/////////////////////////////////////////////////////////////////////
	// Dice Redeployment System

	// Check if there's a connected path between two areas through owned territory
	this.has_connected_path = function(from, to) {
		if (from === to) return true;

		var pn = this.adat[from].arm;
		var visited = {};
		var queue = [from];
		visited[from] = true;

		// Breadth-first search through connected owned territories
		while (queue.length > 0) {
			var current = queue.shift();

			// Check all adjacent areas
			for (var i = 0; i < this.AREA_MAX; i++) {
				if (this.adat[i].size === 0) continue;
				if (visited[i]) continue;
				if (this.adat[i].arm !== pn) continue;
				if (this.adat[current].join[i] !== 1) continue;

				// Found the destination
				if (i === to) return true;

				// Add to queue for further exploration
				visited[i] = true;
				queue.push(i);
			}
		}

		return false;
	}

	// Check if redeployment is valid from one area to another
	this.can_redeploy = function(from, to) {
		// Check that both areas exist
		if (this.adat[from].size === 0 || this.adat[to].size === 0) return false;

		// Must be same owner
		if (this.adat[from].arm !== this.adat[to].arm) return false;

		// Must be connected through a chain of owned territories
		if (!this.has_connected_path(from, to)) return false;

		// Source must have at least 2 dice (leave at least 1)
		if (this.adat[from].dice <= 1) return false;

		return true;
	}

	// Execute redeployment of dice from one area to another
	this.execute_redeploy = function(from, to, count) {
		// Validate count
		if (count < 1 || count > this.adat[from].dice - 1) return false;

		// Limit redeployment to max 3 dice
		if (count > 3) count = 3;

		// Limit by available space on target (max 8 dice total)
		var available_space = 8 - this.adat[to].dice;
		if (count > available_space) count = available_space;

		// If no space available, can't redeploy
		if (count <= 0) return false;

		// Move dice
		this.adat[from].dice -= count;
		this.adat[to].dice += count;

		// Handle 8-dice cap with overflow to stock (shouldn't happen now, but keep for safety)
		if (this.adat[to].dice > 8) {
			var overflow = this.adat[to].dice - 8;
			this.adat[to].dice = 8;

			var pn = this.adat[to].arm;
			this.player[pn].stock += overflow;

			// Cap stock at STOCK_MAX
			if (this.player[pn].stock > this.STOCK_MAX) {
				this.player[pn].stock = this.STOCK_MAX;
			}
		}

		return true;
	}

	// Get list of valid redeployment destinations from a source area
	this.get_redeploy_targets = function(from) {
		var targets = [];
		var pn = this.adat[from].arm;

		// Find all areas connected through chains of owned territory
		for (var i = 0; i < this.AREA_MAX; i++) {
			if (this.adat[i].size === 0) continue;
			if (this.adat[i].arm !== pn) continue;
			if (i === from) continue;
			if (!this.has_connected_path(from, i)) continue;

			targets.push(i);
		}

		return targets;
	}

	/////////////////////////////////////////////////////////////////////
	// AI Alliance System

	// Helper: Record an attack for alliance evaluation
	this.record_attack = function(from_player, to_player, dice_lost) {
		// Record in current attack history
		if (!this.attack_history_current[from_player]) {
			this.attack_history_current[from_player] = [];
		}
		if (this.attack_history_current[from_player].indexOf(to_player) === -1) {
			this.attack_history_current[from_player].push(to_player);
		}

		// Check if this was a betrayal (attacking a former ally)
		if (this.are_allied(from_player, to_player)) {
			if (!this.alliance_betrayals[from_player]) {
				this.alliance_betrayals[from_player] = 0;
			}
			this.alliance_betrayals[from_player]++;
		}

		// Check if this was significant damage (>50% of target's dice)
		var target_power = this.previous_round_power[to_player] || this.player[to_player].dice_c;
		if (dice_lost > target_power * 0.5) {
			var key = from_player + "_" + to_player;
			this.significant_damage_current_round[key] = true;
		}
	}

	// Helper: Start new round tracking
	this.increment_round = function() {
		this.current_round++;

		// Move current attacks to previous
		this.attack_history_previous = this.attack_history_current;
		this.attack_history_current = {};

		// Move current damage to previous, clear current
		this.significant_damage_previous_round = this.significant_damage_current_round;
		this.significant_damage_current_round = {};

		// Save current power levels for next round comparison
		for (var i = 0; i < 8; i++) {
			this.previous_round_power[i] = this.player[i].dice_c;
		}
	}

	// Helper: Check if player attacked target in previous round
	this.attacked_last_round = function(from_player, to_player) {
		if (!this.attack_history_previous[from_player]) return false;
		return this.attack_history_previous[from_player].indexOf(to_player) !== -1;
	}

	// Helper: Check if target got weaker since last round
	this.target_got_weaker = function(player) {
		var prev = this.previous_round_power[player] || 0;
		var current = this.player[player].dice_c || 0;
		return current < prev;
	}

	// Propose an alliance between two players
	this.propose_alliance = function(from, to, type, duration) {
		// Can't ally with yourself
		if (from === to) return false;

		// Check if players are still in game
		if (this.player[from].area_tc === 0 || this.player[to].area_tc === 0) return false;

		// Limit to 1 alliance at a time - reject if proposer already has an alliance
		if (this.alliances[from]) return false;

		// NEVER accept if target has existing alliance (Criterion 5)
		if (this.alliances[to]) return false;

		// NEVER accept if proposer attacked target this round (Criterion 3)
		if (this.attack_history_current[from] &&
		    this.attack_history_current[from].indexOf(to) !== -1) {
			return false;
		}

		// Evaluate alliance using new criteria
		var acceptance_score = this.evaluate_alliance(from, to, type);

		// Accept if score is 50% or above (>= 0.5 threshold)
		if (acceptance_score >= 0.5) {
			// Create bilateral alliance with duration (default 3 rounds)
			this.alliances[to] = {target: from, turns_remaining: duration, type: type};
			this.alliances[from] = {target: to, turns_remaining: duration, type: type};
			return true;
		}

		return false;
	}

	// Evaluate whether AI should accept alliance proposal
	// Uses 8 criteria to determine acceptance likelihood
	this.evaluate_alliance = function(from, to, type) {
		var score = 0.3;  // Base acceptance score (30%)

		// Criterion 1: More likely in first round
		if (this.current_round === 0) {
			score += 0.25;  // +25% in first round
		}

		// Criterion 2: More likely when proposer is more powerful than target
		var from_power = this.player[from].dice_c;
		var to_power = this.player[to].dice_c;
		if (from_power > to_power) {
			var power_ratio = from_power / (to_power || 1);
			// Scale bonus: 1.1x = +0.05, 1.5x = +0.15, 2x = +0.25
			score += Math.min(0.25, (power_ratio - 1) * 0.5);
		}

		// Criterion 4: Slightly more likely if target got weaker since last round
		if (this.target_got_weaker(to)) {
			score += 0.1;
		}

		// Criterion 6: More likely if same round their alliance expired
		var alliance_key = to + "_" + from;  // Check if target->from alliance expired
		if (this.alliance_expiry_round[alliance_key] === this.current_round) {
			score += 0.2;  // Nostalgic for the alliance
		}

		// Criterion 7: Less likely if proposer has attacked former allies (accumulates)
		var betrayal_count = this.alliance_betrayals[from] || 0;
		if (betrayal_count > 0) {
			score -= betrayal_count * 0.15;  // -15% per betrayal (stacks)
		}

		// Criterion 8: VERY likely if proposer significantly damaged target last round
		var damage_key = from + "_" + to;
		if (this.significant_damage_previous_round[damage_key]) {
			score += 0.4;  // +40% - fear-based alliance
		}

		// Small random factor for variety
		score += (Math.random() - 0.5) * 0.1;

		return score;
	}

	// Get the dominant player (>40% of total dice)
	this.get_dominant_player = function() {
		var total_dice = 0;
		var i;

		for (i = 0; i < 8; i++) {
			total_dice += this.player[i].dice_c;
		}

		for (i = 0; i < 8; i++) {
			if (this.player[i].dice_c > total_dice * 0.4) {
				return i;
			}
		}

		return -1;  // No dominant player
	}

	// Update alliance turn counters (call at end of each player turn)
	this.update_alliances = function() {
		var expired = [];

		// Decrement alliance turn counters
		for (var pn in this.alliances) {
			if (this.alliances.hasOwnProperty(pn)) {
				this.alliances[pn].turns_remaining--;

				if (this.alliances[pn].turns_remaining <= 0) {
					expired.push(pn);
					// Track when this alliance expired (for criterion 6)
					var target = this.alliances[pn].target;
					var key = pn + "_" + target;
					this.alliance_expiry_round[key] = this.current_round;
				}
			}
		}

		// Remove expired alliances
		for (var i = 0; i < expired.length; i++) {
			delete this.alliances[expired[i]];
		}

		return expired;
	}

	// Check if two players are allied
	this.are_allied = function(pn1, pn2) {
		if (this.alliances[pn1] && this.alliances[pn1].target === pn2) {
			return true;
		}
		return false;
	}

	// Get alliance info for a player
	this.get_alliance_info = function(pn) {
		if (this.alliances[pn]) {
			return this.alliances[pn];
		}
		return null;
	}
}



