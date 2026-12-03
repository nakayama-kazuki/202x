export class cGridRule {
	static #ruleDB = {
		square : {
			shift : null,
			delta : new Map([
				[  0, [[-1,  0]]],
				[ 45, [[-1, +1]]],
				[ 90, [[ 0, +1]]],
				[135, [[+1, +1]]],
				[180, [[+1,  0]]],
				[225, [[+1, -1]]],
				[270, [[ 0, -1]]],
				[315, [[-1, -1]]]
			])
		},
		hexPointyTopped : {
			/*
				0, 2, ...

				@@
				@+@
				@@

				1, 3, ...

				 @@
				@+@
				 @@
			*/
			shift : 'row',
			delta : new Map([
				[ 30, [[-1,  0], [-1, +1]]],
				[ 90, [[ 0, +1], [ 0, +1]]],
				[150, [[+1,  0], [+1, +1]]],
				[210, [[+1, -1], [+1,  0]]],
				[270, [[ 0, -1], [ 0, -1]]],
				[330, [[-1, -1], [-1,  0]]]
			])
		},
		hexFlatTopped : {
			/*
				0, 2, ...

				@@@
				@+@
				 @

				1, 3, ...

				 @
				@+@
				@@@
			*/
			shift : 'col',
			delta : new Map([
				[  0, [[-1,  0], [-1,  0]]],
				[ 60, [[-1, +1], [ 0, +1]]],
				[120, [[ 0, +1], [+1, +1]]],
				[180, [[+1,  0], [+1,  0]]],
				[240, [[ 0, -1], [+1, -1]]],
				[300, [[-1, -1], [ 0, -1]]]
			])
		}
	};
	static #angleKey(in_angle) {
		return ((in_angle % 360) + 360) % 360;
	}
	size;
	#rule;
	#edge;
	#rotatable = new Map();
	constructor(in_format, in_size, in_edge = {row : true, col : true}) {
		if (Object.hasOwn(cGridRule.#ruleDB , in_format)) {
			this.#rule = cGridRule.#ruleDB[in_format];
		} else {
			throw new Error('unsupported format ' + in_format);
		}
		const shift = this.#rule.shift;
		if (shift) {
			if (!in_edge[shift] && (in_size[shift] % 2 === 1)) {
				throw new Error('invalid parameters for ' + in_format);
			}
		}
		this.size = in_size;
		this.#edge = in_edge;
		for (const angle of this.#rule.delta.keys()) {
			let loop, compatible = true;
			switch (angle) {
			case 0 :
			case 180 :
				loop = !this.#edge.row;
				break;
			case 90 :
			case 270 :
				loop = !this.#edge.col;
				break;
			default :
				loop = !this.#edge.row && !this.#edge.col;
				compatible = this.isCyclicSize();
				break;
			}
			this.#rotatable.set(angle, loop && compatible);
		}
	}
	isCyclicSize() {
		return (this.size.col % this.size.row === 0) || (this.size.row % this.size.col === 0);
	}
	get shift() {
		return this.#rule.shift;
	}
	get angleArr() {
		return Array.from(this.#rule.delta.keys());
	}
	get pairArr() {
		return this.angleArr.filter(in_angle => in_angle < 180).map(in_angle => {
			return [in_angle, [in_angle, in_angle + 180]];
		});
	}
	rotatable(in_angle) {
		return this.#rotatable.get(cGridRule.#angleKey(in_angle)) ?? false;
	}
	rotatableFixedCol() {
		return this.rotatable(0);
		//return this.rotatable(180);
	}
	rotatableFixedRow() {
		return this.rotatable(90);
		//return this.rotatable(270);
	}
	#next(in_row, in_col, in_angle) {
		/*
			[ ][ ][ ][ ][ ]
			[ ][ ][ ][#][ ]
			[ ][ ][@][ ][ ]
			[ ][ ][ ][ ][ ]
			[ ][ ][ ][ ][ ]
		*/
		const deltaArr = this.#rule.delta.get(cGridRule.#angleKey(in_angle));
		if (!deltaArr) {
			throw new Error('unsupported angle : ' + in_angle);
		}
		const shift = this.#rule.shift;
		const pos = {row : in_row, col : in_col};
		const [dr, dc] = deltaArr[(shift ? pos[shift] % deltaArr.length : 0)];
		let row = in_row + dr;
		let col = in_col + dc;
		if (row < 0 || row >= this.size.row) {
			if (this.#edge.row) {
				return null;
			}
			row = (row + this.size.row) % this.size.row;
		}
		if (col < 0 || col >= this.size.col) {
			if (this.#edge.col) {
				return null;
			}
			col = (col + this.size.col) % this.size.col;
		}
		return {row, col};
	}
	ray(in_row, in_col, in_angle, in_includeSelf = true) {
		/*
			[ ][ ][ ][ ][#]
			[ ][ ][ ][#][ ]
			[ ][ ][@][ ][ ]
			[ ][ ][ ][ ][ ]
			[ ][ ][ ][ ][ ]
		*/
		const indexes = [];
		let next = {
			row : in_row,
			col : in_col
		};
		let cyclic = false;
		if (in_includeSelf) {
			indexes.push(next);
		}
		while (true) {
			next = this.#next(next.row, next.col, in_angle);
			if (!next) {
				break;
			}
			if (next.row === in_row && next.col === in_col) {
				cyclic = true;
				break;
			}
			indexes.push(next);
		}
		return {indexes, cyclic};
	}
	line(in_row, in_col, in_angle, in_includeSelf = true) {
		/*
			[ ][ ][ ][ ][#]
			[ ][ ][ ][#][ ]
			[ ][ ][@][ ][ ]
			[ ][#][ ][ ][ ]
			[#][ ][ ][ ][ ]
		*/
		const forward = this.ray(in_row, in_col, in_angle, in_includeSelf);
		if (forward.cyclic) {
			return forward;
		}
		const backward = this.ray(in_row, in_col, in_angle + 180, false);
		return {
			indexes : [...backward.indexes.toReversed(), ...forward.indexes],
			cyclic : false
		};
	}
	neighbor(in_row, in_col) {
		/*
			[ ][ ][ ][ ][ ]
			[ ][#][#][#][ ]
			[ ][#][@][#][ ]
			[ ][#][#][#][ ]
			[ ][ ][ ][ ][ ]
		*/
		const result = new Map();
		for (const angle of this.#rule.delta.keys()) {
			const next = this.#next(in_row, in_col, angle);
			if (next) {
				result.set(angle, next);
			}
		}
		return result;
	}
	radiating(in_row, in_col, in_includeSelf = true) {
		/*
			[#][ ][#][ ][#]
			[ ][#][#][#][ ]
			[#][#][@][#][#]
			[ ][#][#][#][ ]
			[#][ ][#][ ][#]
		*/
		const result = new Map();
		for (const angle of this.#rule.delta.keys()) {
			result.set(angle, this.ray(in_row, in_col, angle, in_includeSelf));
		}
		return result;
	}
}
